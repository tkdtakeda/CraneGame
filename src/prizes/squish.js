import { quatFromEuler } from '../core/MathUtil.js';
import { simMesh } from '../core/softShape.js';
import { PRIZE_GROUPS } from './Prize.js';

/**
 * Squishy stuffing, simulated by Rapier's own soft bodies — only where it
 * matters.
 *
 * A squishy shape (torso, head, a pillow half ...) has two forms:
 *  - at rest: a rigid collider of the shape on its skeleton body, slightly
 *    inside the visible one like all fabric (cheap; a pile of these sleeps
 *    like any other);
 *  - near the claw (game/SquishDirector.js switches it): a soft body, a
 *    coarse closed surface of particles held in shape by shape matching and
 *    volume preservation. It collides through its deforming surface, so a
 *    claw toe really sinks in, the cloth wraps around it, and squeezing too
 *    hard makes it squirt out.
 * The soft body is always built in exactly the rigid collider's shape at the
 * skeleton's pose, so switching never makes the part jump or overlap.
 *
 * While soft, it is tied to the prize's rigid skeleton (core or limb body)
 * through a cluster proxy, the rigid "average" of all its particles, with a
 * fixed joint: the part moves with the skeleton (limbs, ears and the ball
 * chain stay attached) while its surface dents.
 *
 * The view bends a fine mesh over the coarse surface (render/SquishDeformer.js);
 * at rest the surface simply follows the skeleton.
 *
 * Spec, on a core or limb part:  squish: true | { frequency, dampingRatio, skinShare, particleRadius }
 */

export const SQUISH_DEFAULTS = {
  frequency: 40,        // Hz of the shape-holding springs: lower = softer (and grippier) stuffing
  dampingRatio: 3,      // stuffing soaks up motion (overdamped): no bounce, no contact jitter in a pile
  skinShare: 0.85,      // share of the part's mass in the soft body (the rest stays on the skeleton)
  particleRadius: 0.004, // collision thickness of the cloth (m)
  linearDamping: 0,     // air/fibre drag on the particles (1/s)
  pgsIterations: 3,     // extra contact iterations for the body and what it touches (Rapier default; 0 lets piles chatter)
  segments: 8,          // coarse surface resolution: particles around ...
  rings: 5,             // ... and from pole to pole
};

function rotate(q, v) {
  const { x, y, z, w } = q;
  const [vx, vy, vz] = v;
  const tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx);
  return [vx + w * tx + (y * tz - z * ty), vy + w * ty + (z * tx - x * tz), vz + w * tz + (x * ty - y * tx)];
}

function qmul(a, b) {
  return {
    w: a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z,
    x: a.w * b.x + a.x * b.w + a.y * b.z - a.z * b.y,
    y: a.w * b.y - a.x * b.z + a.y * b.w + a.z * b.x,
    z: a.w * b.z + a.x * b.y - a.y * b.x + a.z * b.w,
  };
}

const conj = (q) => ({ x: -q.x, y: -q.y, z: -q.z, w: q.w });

/**
 * One squishy part. Rigid until activate(), soft until deactivate().
 * The view reads `rest`, `indices` and `positions()` (either form).
 */
export class SquishSkin {
  constructor({ id, physics, owner, rigid, shape, at, rot, mass, material, opts }) {
    // `shape` is the collision shape: the same as the rigid form's (a little
    // inside the visible one, like all fabric), so a switch never overlaps
    // what is touching the part. The view keeps the visible size on top of it.
    this.id = id;            // matches the view mesh's userData.squishId
    this.physics = physics;
    this.owner = owner;      // rigid skeleton body (core or limb)
    this.rigid = rigid;      // the at-rest collider on the owner (same shape)
    this.shape = shape;
    this.at = at;
    this.qShape = quatFromEuler(rot[0], rot[1], rot[2]);
    this.mass = mass;
    this.material = material;
    this.o = { ...SQUISH_DEFAULTS, ...(opts === true ? {} : opts) };
    const mesh = simMesh(shape, this.o.particleRadius, { segments: this.o.segments, rings: this.o.rings });
    this.rest = mesh.vertices;   // particle rest positions in the shape's own frame
    this.indices = mesh.indices; // surface triangles (particle indices)
    this.groupId = null;         // self-collision group (the prize)
    this.soft = null;
    this.proxy = null;
    this.joint = null;
    this.restWorld = new Float32Array(this.rest.length * 3);
    // Bounding radius around the part's centre (for "is the claw within reach").
    this.radius = Math.max(...this.rest.map((v) => Math.hypot(v[0], v[1], v[2]))) + this.o.particleRadius;
  }

  get active() { return this.soft !== null; }

  /** World positions of the surface particles (at rest: carried by the skeleton). */
  positions() {
    if (this.soft) return this.soft.particlePositions();
    const q = this.owner.rotation();
    const p = this.owner.translation();
    this.rest.forEach((v, i) => {
      const w = rotate(q, rotate(this.qShape, v).map((c, k) => c + this.at[k]));
      this.restWorld[i * 3] = w[0] + p.x;
      this.restWorld[i * 3 + 1] = w[1] + p.y;
      this.restWorld[i * 3 + 2] = w[2] + p.z;
    });
    return this.restWorld;
  }

  /** World position of the part's centre (where the director measures from). */
  centre() {
    const w = rotate(this.owner.rotation(), this.at);
    const p = this.owner.translation();
    return { x: p.x + w[0], y: p.y + w[1], z: p.z + w[2] };
  }

  /**
   * How fast the part as a whole moves (m/s; the skeleton's point speed at the
   * part's surface). The particles themselves are not used: in a pile a soft
   * surface keeps trembling by a fraction of a mm, which a rigid part would
   * not, so that motion is no reason to stay soft.
   */
  speed() {
    const v = this.owner.linvel();
    const w = this.owner.angvel();
    return Math.hypot(v.x, v.y, v.z) + Math.hypot(w.x, w.y, w.z) * this.radius;
  }

  /** Rigid bodies the engine made for the soft body (for self-collision filtering). */
  bodies() { return this.soft ? [this.soft.rootBody(), this.proxy].filter(Boolean) : []; }

  /** Rigid → soft, in the rest shape where the skeleton is now. */
  activate() {
    if (this.soft) return;
    const { physics, owner, o } = this;
    const R = physics.R;
    const qOwner = owner.rotation();
    const pOwner = owner.translation();
    const world = Float32Array.from(this.positions());

    const surface = R.ColliderDesc.ball(0.01)
      .setFriction(this.material.friction)
      .setRestitution(this.material.restitution)
      .setCollisionGroups(PRIZE_GROUPS)
      .setActiveHooks(R.ActiveHooks.FILTER_CONTACT_PAIRS);
    const desc = R.SoftBodyDesc.trimesh(world, new Uint32Array(this.indices))
      .setMass(this.mass * o.skinShare)
      .setParticleRadius(o.particleRadius)
      .setVolumePreservation(true)
      .setSoftness(o.frequency, o.dampingRatio)
      .setLinearDamping(o.linearDamping)
      .setAdditionalPgsIterations(o.pgsIterations)
      .setSurfaceCollider(surface);
    this.rigid.setEnabled(false); // (a disabled collider also leaves the body's mass)
    this.soft = physics.createSoftBody(desc);
    const cluster = physics.addSoftBodyCluster(this.soft, [...Array(this.soft.numParticles()).keys()]);
    this.proxy = this.soft.clusterProxy(cluster);
    // Start with the skeleton's motion, so a falling or carried part does not lag.
    const v = owner.linvel();
    for (let i = 0; i < this.soft.numParticles(); i++) this.soft.setParticleVelocity(i, v);

    // Tie the part to the skeleton where it is now.
    const pp = this.proxy.translation();
    const qi = conj(qOwner);
    const anchor = rotate(qi, [pp.x - pOwner.x, pp.y - pOwner.y, pp.z - pOwner.z]);
    this.joint = physics.createJoint(
      R.JointData.fixed({ x: anchor[0], y: anchor[1], z: anchor[2] }, qmul(qi, this.proxy.rotation()), { x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 0, w: 1 }),
      owner, this.proxy,
    );
    this.joint.setContactsEnabled(false);
    if (this.groupId !== null) physics.setSelfGroup(this.bodies(), this.groupId);
    owner.wakeUp();
  }

  /** Soft → rigid (the stuffing has relaxed back to its rest shape by now). */
  deactivate() {
    if (!this.soft) return;
    const { physics } = this;
    physics.clearSelfGroup(this.bodies());
    physics.removeJoint(this.joint);
    physics.removeSoftBody(this.soft);
    this.soft = this.proxy = this.joint = null;
    this.rigid.setEnabled(true);
  }

  /** After the skeleton jumped (teleport): the proxy coupling does not survive a jump. */
  rebuild() {
    if (!this.soft) return;
    this.deactivate();
    this.activate();
  }

  destroy() { this.deactivate(); }

  setSelfGroup(id) {
    this.groupId = id;
    this.physics.setSelfGroup(this.bodies(), id);
  }
}

/**
 * Build a squishy part on `owner` (a dynamic rigid body already placed in
 * the world), starting in its rigid form. `at`/`rot` place the shape in the
 * owner's frame.
 */
export function buildSquish(builder, prize, { id, owner, shape, rigidShape = shape, at = [0, 0, 0], rot = [0, 0, 0], mass, material, opts }) {
  const o = { ...SQUISH_DEFAULTS, ...(opts === true ? {} : opts) };
  // At rest: the shape as the stuffing sits under its own weight (like every
  // other fabric part, a little inside the visible shape: the soft body sags
  // about as much), carrying the soft body's share of the mass.
  const rigid = builder.collider(owner, rigidShape, { mass: mass * o.skinShare, material, at, rot });
  const skin = new SquishSkin({ id, physics: builder.physics, owner, rigid, shape: rigidShape, at, rot, mass, material, opts });

  // What always stays on the skeleton (so it has mass even while the part is soft).
  const bone = mass * (1 - o.skinShare);
  const r = 0.4 * Math.max(shape.r ?? 0, shape.hx ?? 0, shape.hy ?? 0, 0.01);
  const extra = (prize.boneMass.get(owner) || { m: 0, I: 0 });
  extra.m += bone;
  extra.I += 0.4 * bone * r * r;
  prize.boneMass.set(owner, extra);
  owner.setAdditionalMassProperties(extra.m, { x: 0, y: 0, z: 0 }, { x: extra.I, y: extra.I, z: extra.I }, { x: 0, y: 0, z: 0, w: 1 }, true);

  prize.squish.push(skin);
  return skin;
}
