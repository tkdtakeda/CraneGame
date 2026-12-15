import { quatFromEuler } from '../core/MathUtil.js';
import { simMesh } from '../core/softShape.js';
import { PRIZE_GROUPS } from './Prize.js';

/**
 * Squishy stuffing, simulated by Rapier's own soft bodies.
 *
 * A squishy shape (torso, head, a pillow half ...) becomes a soft body: a
 * coarse closed surface of particles held in shape by shape matching and
 * volume preservation (stuffing keeps its volume, cloth keeps its shape).
 * It collides through its deforming surface, so a claw toe really sinks in,
 * the cloth wraps around it, and squeezing too hard makes it squirt out.
 *
 * The soft body is tied to the prize's rigid skeleton (its core or limb
 * body) through a cluster proxy, the rigid "average" of all its particles,
 * with a fixed joint: the part as a whole moves with the skeleton (limbs,
 * ears and the ball chain stay attached) while its surface still dents.
 *
 * The view bends a fine mesh over the coarse surface (render/SquishDeformer.js).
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
  rings: 5,             // ... and from pole to pole (cost grows with their product)     // extra contact iterations for the body and what it touches (Rapier default 3)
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
 * One squishy part: owns its soft body, cluster proxy and the joint to the
 * skeleton, and can rebuild them (a teleport must: the proxy coupling does
 * not survive a jump). The view reads `rest`, `indices` and `positions()`.
 */
export class SquishSkin {
  constructor({ id, physics, owner, shape, at, rot, mass, material, opts }) {
    this.id = id;            // matches the view mesh's userData.squishId
    this.physics = physics;
    this.owner = owner;      // rigid skeleton body (core or limb)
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
  }

  /** World positions of the particles, flattened. */
  positions() { return this.soft.particlePositions(); }

  /** Rigid bodies the engine made for this soft body (for self-collision filtering). */
  bodies() { return this.soft ? [this.soft.rootBody(), this.proxy].filter(Boolean) : []; }

  /** Create the soft body in its rest shape where the skeleton is now. */
  build() {
    const { physics, owner, o } = this;
    const R = physics.R;
    const qOwner = owner.rotation();
    const pOwner = owner.translation();
    const world = new Float32Array(this.rest.length * 3);
    this.rest.forEach((v, i) => {
      const w = rotate(qOwner, rotate(this.qShape, v).map((c, k) => c + this.at[k]));
      world[i * 3] = w[0] + pOwner.x;
      world[i * 3 + 1] = w[1] + pOwner.y;
      world[i * 3 + 2] = w[2] + pOwner.z;
    });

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
    this.soft = physics.createSoftBody(desc);
    const cluster = physics.addSoftBodyCluster(this.soft, [...Array(this.soft.numParticles()).keys()]);
    this.proxy = this.soft.clusterProxy(cluster);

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
  }

  destroy() {
    const { physics } = this;
    physics.clearSelfGroup(this.bodies());
    physics.removeJoint(this.joint);
    physics.removeSoftBody(this.soft);
    this.soft = this.proxy = this.joint = null;
  }

  /** After the skeleton jumped (teleport): start again from the rest shape there. */
  rebuild() {
    this.destroy();
    this.build();
  }

  setSelfGroup(id) {
    this.groupId = id;
    this.physics.setSelfGroup(this.bodies(), id);
  }
}

/**
 * Build a squishy part on `owner` (a dynamic rigid body already placed in
 * the world). `at`/`rot` place the shape in the owner's frame.
 */
export function buildSquish(builder, prize, { id, owner, shape, at = [0, 0, 0], rot = [0, 0, 0], mass, material, opts }) {
  const skin = new SquishSkin({ id, physics: builder.physics, owner, shape, at, rot, mass, material, opts });
  skin.build();

  // What stays on the skeleton (it may have no collider of its own).
  const bone = mass * (1 - skin.o.skinShare);
  const r = 0.4 * Math.max(shape.r ?? 0, shape.hx ?? 0, shape.hy ?? 0, 0.01);
  const extra = (prize.boneMass.get(owner) || { m: 0, I: 0 });
  extra.m += bone;
  extra.I += 0.4 * bone * r * r;
  prize.boneMass.set(owner, extra);
  owner.setAdditionalMassProperties(extra.m, { x: 0, y: 0, z: 0 }, { x: extra.I, y: extra.I, z: extra.I }, { x: 0, y: 0, z: 0, w: 1 }, true);

  prize.squish.push(skin);
  return skin;
}
