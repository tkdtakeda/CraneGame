import { GROUP, groups } from '../config/machine.js';
import { poseApply, quatFromEuler } from '../core/MathUtil.js';
import { softBoxPoints } from '../core/softShape.js';

export const PRIZE_GROUPS = groups(GROUP.PRIZE, GROUP.STATIC | GROUP.PRIZE | GROUP.CLAW);

let nextId = 1;

/**
 * Runtime prize instance: a set of rigid bodies (parts) joined by joints.
 * `source` distinguishes sample-loaded prizes from user-defined ones so
 * that "clear samples" never touches user content.
 */
export class Prize {
  constructor({ type, variant, source }) {
    this.id = nextId++;
    this.type = type;          // definition from PrizeRegistry
    this.variant = variant;    // variant data (colours, sizes, label)
    this.source = source;      // 'sample' | 'user'
    /** @type {{key:string, body:any}[]} */
    this.parts = [];
    this.joints = [];
    /** @type {import('./squish.js').SquishSkin[]} squishy surfaces (view bends its mesh by them) */
    this.squish = [];
    /** extra skeleton mass left behind by squishy parts, per body */
    this.boneMass = new Map();
    this.core = null;
    this.won = false;
    this.wonAt = 0;
  }

  get label() { return this.variant.label; }
  get mass() { return this.variant.mass; }

  addPart(key, body, isCore = false) {
    this.parts.push({ key, body });
    if (isCore) this.core = body;
    return body;
  }

  addJoint(joint) {
    this.joints.push(joint);
    return joint;
  }

  position() { return this.core.translation(); }

  /** Teleport the whole prize (used when something escapes the cabinet). */
  teleport(x, y, z) {
    const c = this.core.translation();
    const dx = x - c.x, dy = y - c.y, dz = z - c.z;
    for (const { body } of this.parts) {
      const p = body.translation();
      body.setTranslation({ x: p.x + dx, y: p.y + dy, z: p.z + dz }, true);
      body.setLinvel({ x: 0, y: 0, z: 0 }, true);
      body.setAngvel({ x: 0, y: 0, z: 0 }, true);
    }
    for (const skin of this.squish) skin.rebuild();
  }



  /** Called once the type builder is done. */
  finishBuild(physics) {
    if (!this.squish.length) return;
    // A squishy surface must not collide with its own skeleton, limbs or other soft parts.
    physics.setSelfGroup(this.parts.map((p) => p.body), this.id);
    for (const skin of this.squish) skin.setSelfGroup(this.id);
  }

  destroy(physics) {
    for (const skin of this.squish) skin.destroy();
    physics.clearSelfGroup(this.parts.map((p) => p.body));
    for (const j of this.joints) physics.removeJoint(j);
    for (const { body } of this.parts) physics.removeBody(body);
    this.parts = [];
    this.joints = [];
    this.squish = [];
  }
}

/**
 * Helper for prize type builders: creates bodies/colliders in the prize's
 * local frame and transforms them by the spawn pose.
 */
export class PrizeBuilder {
  constructor(physics, pose) {
    this.physics = physics;
    this.R = physics.R;
    this.pose = pose; // { position, rotation }
  }

  /** Dynamic body at a local offset of the prize frame. */
  body(local = { x: 0, y: 0, z: 0 }, opts = {}) {
    const { R, pose } = this;
    const p = this.toWorld(local);
    const desc = R.RigidBodyDesc.dynamic()
      .setTranslation(p.x, p.y, p.z)
      .setRotation(pose.rotation)
      .setLinearDamping(opts.linearDamping ?? 0.05)
      .setAngularDamping(opts.angularDamping ?? 0.2)
      .setCcdEnabled(opts.ccd ?? false);
    return this.physics.createBody(desc);
  }

  /**
   * Attach a collider. shape: {kind:'ball'|'capsule'|'cuboid'|'roundCuboid'|'softBox'|'cylinder'|'cone'|'hull', ...}
   * at: local position inside the body, rot: euler [x,y,z].
   */
  collider(body, shape, { mass, material, at = [0, 0, 0], rot = [0, 0, 0] }) {
    const { R } = this;
    let desc;
    switch (shape.kind) {
      case 'ball': desc = R.ColliderDesc.ball(shape.r); break;
      case 'capsule': desc = R.ColliderDesc.capsule(shape.halfHeight, shape.r); break;
      case 'cylinder': desc = R.ColliderDesc.cylinder(shape.halfHeight, shape.r); break;
      case 'cone': desc = R.ColliderDesc.cone(shape.halfHeight, shape.r); break;
      case 'softBox':
        // Same flattened ellipsoid as the mesh (core/softShape.js): no invisible corners.
        desc = R.ColliderDesc.convexHull(new Float32Array(softBoxPoints(shape).flat()))
          || R.ColliderDesc.roundCuboid(shape.hx, shape.hy, shape.hz, shape.round);
        break;
      case 'roundCuboid': desc = R.ColliderDesc.roundCuboid(shape.hx, shape.hy, shape.hz, shape.round); break;
      case 'hull':
        desc = R.ColliderDesc.convexHull(new Float32Array(shape.points.flat()))
          || R.ColliderDesc.ball(0.03); // hull computation never fails for sane data
        break;
      default: desc = R.ColliderDesc.cuboid(shape.hx, shape.hy, shape.hz); break;
    }
    desc.setTranslation(at[0], at[1], at[2])
      .setRotation(quatFromEuler(rot[0], rot[1], rot[2]))
      .setMass(mass)
      .setFriction(material.friction)
      .setRestitution(material.restitution)
      .setCollisionGroups(PRIZE_GROUPS);
    return this.physics.createCollider(desc, body);
  }

  toWorld(local) {
    return poseApply(this.pose, local);
  }
}
