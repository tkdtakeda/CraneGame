import { GROUP, MATERIAL, groups } from '../config/machine.js';
import { quatFromEuler, quatMul, quatRotate, vlen, vsub } from '../core/MathUtil.js';
import { CLAW_TYPES } from './clawTypes.js';

const CLAW_GROUPS = groups(GROUP.CLAW, GROUP.STATIC | GROUP.PRIZE);

/**
 * Physical claw mechanism:
 *   winch (kinematic, follows the gantry) ─rope─▶ head (dynamic) ─hinges─▶ arms
 *
 * The rope only limits the maximum distance, exactly like a real string:
 * when the claw lands on prizes the rope goes slack, which the controller
 * detects to stop lowering (the same principle real machines use).
 * Arms are driven by force-limited position motors: the torque cap is the
 * "arm power" setting.
 */
export class ClawRig {
  constructor(physics, typeId, { ropeLength, position }) {
    this.physics = physics;
    this.typeId = typeId;
    this.type = CLAW_TYPES[typeId];
    this.ropeLength = ropeLength;
    this.armTarget = this.type.angles.rest;
    this.gripTorque = 0.5;
    this.winchPos = { ...position };
    this.arms = [];   // { body, joint, yaw, segments }
    this.build();
  }

  build() {
    const { R } = this.physics;
    const t = this.type;
    const { x, y, z } = this.winchPos;

    // Winch: kinematic anchor point for the rope.
    this.winch = this.physics.createBody(
      R.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z),
    );

    // Head: heavy hub, rotation locked (guided by the rope + gantry rails in reality).
    const headY = y - this.ropeLength - t.head.halfHeight;
    this.head = this.physics.createBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(x, headY, z)
        .enabledRotations(false, false, false)
        .setLinearDamping(0.6)
        .setCanSleep(false)
        .setCcdEnabled(true),
    );
    this.physics.createCollider(
      R.ColliderDesc.cylinder(t.head.halfHeight, t.head.radius)
        .setMass(t.head.mass)
        .setFriction(MATERIAL.clawMetal.friction)
        .setCollisionGroups(CLAW_GROUPS),
      this.head,
    );

    this.rope = this.physics.createJoint(
      R.JointData.rope(this.ropeLength, { x: 0, y: 0, z: 0 }, { x: 0, y: t.head.halfHeight, z: 0 }),
      this.winch, this.head,
    );

    for (const yaw of t.armYaws) this.arms.push(this.buildArm(yaw, headY));
    this.applyMotors();
  }

  /** Builds one arm body hinged on the head. */
  buildArm(yaw, headY) {
    const { R } = this.physics;
    const t = this.type;
    const qYaw = quatFromEuler(0, yaw, 0);
    // Local frame is not rotated: we rotate collider shapes instead so the
    // hinge axis is identical in both bodies (keeps joint angles intuitive).
    const radial = quatRotate(qYaw, { x: 1, y: 0, z: 0 });
    const axis = quatRotate(qYaw, { x: 0, y: 0, z: 1 });
    // Positive rotation about this axis moves the toe outward (= open).
    const hingeLocal = { x: radial.x * t.hingeRadius, y: t.hingeY, z: radial.z * t.hingeRadius };
    const hingeWorld = { x: this.winchPos.x + hingeLocal.x, y: headY + hingeLocal.y, z: this.winchPos.z + hingeLocal.z };

    const body = this.physics.createBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(hingeWorld.x, hingeWorld.y, hingeWorld.z)
        .setAngularDamping(1.5)
        .setCanSleep(false)
        .setCcdEnabled(true),
    );

    const segments = [];
    const segMass = t.armMass / (t.profile.length - 1);
    for (let i = 0; i < t.profile.length - 1; i++) {
      const [ax, ay] = t.profile[i];
      const [bx, by] = t.profile[i + 1];
      const len = Math.hypot(bx - ax, by - ay);
      const tilt = Math.atan2(by - ay, bx - ax); // angle in the radial plane
      const cLocal = { x: (ax + bx) / 2, y: (ay + by) / 2, z: 0 };
      const center = quatRotate(qYaw, cLocal);
      const rot = quatMul(qYaw, quatFromEuler(0, 0, tilt));
      this.physics.createCollider(
        R.ColliderDesc.cuboid(len / 2 + 0.002, t.armThickness / 2, t.armHalfWidth)
          .setTranslation(center.x, center.y, center.z)
          .setRotation(rot)
          .setMass(segMass)
          .setFriction(MATERIAL.clawMetal.friction)
          .setRestitution(0)
          .setCollisionGroups(CLAW_GROUPS),
        body,
      );
      segments.push({ center, rot, len });
    }

    const joint = this.physics.createJoint(
      R.JointData.revolute(hingeLocal, { x: 0, y: 0, z: 0 }, axis),
      this.head, body,
    );
    joint.setContactsEnabled(false);
    joint.setLimits(t.angles.min, t.angles.max);
    joint.configureMotorModel(R.MotorModel.ForceBased);
    return { body, joint, yaw, segments };
  }

  applyMotors() {
    const t = this.type;
    for (const arm of this.arms) {
      arm.joint.configureMotorPosition(this.armTarget, t.stiffness, t.damping);
      arm.joint.setMotorMaxForce(this.gripTorque);
    }
  }

  /**
   * Drive arms toward an angle with a torque cap (arm power).
   * Opening uses the return spring's torque (weaker than the grip), so open
   * arms that touch the glass or a guard yield and slide instead of jamming.
   */
  setArms(angleKey, torque) {
    this.armTarget = this.type.angles[angleKey];
    this.gripTorque = angleKey === 'open' ? Math.min(torque, this.type.openTorque ?? torque) : torque;
    this.applyMotors();
  }

  setGripTorque(torque) {
    this.gripTorque = torque;
    this.applyMotors();
  }

  /** Move the winch (called every physics step by the controller). */
  moveWinch(x, y, z) {
    this.winchPos = { x, y, z };
    this.winch.setNextKinematicTranslation(this.winchPos);
  }

  headPosition() { return this.head.translation(); }

  /** Distance by which the rope is shorter than its length (0 = taut). */
  ropeSlack() {
    const h = this.head.translation();
    const anchor = { x: h.x, y: h.y + this.type.head.halfHeight, z: h.z };
    return this.ropeLength - vlen(vsub(this.winchPos, anchor));
  }

  /** Set of rigid-body handles belonging to the claw (for queries). */
  bodyHandles() {
    return new Set([this.head.handle, ...this.arms.map((a) => a.body.handle)]);
  }

  destroy() {
    for (const arm of this.arms) this.physics.removeBody(arm.body);
    this.physics.removeBody(this.head);
    this.physics.removeBody(this.winch);
    this.arms = [];
  }
}
