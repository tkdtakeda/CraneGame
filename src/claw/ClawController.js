import { CABINET, CRANE } from '../config/machine.js';
import { clamp } from '../core/MathUtil.js';
import { Events } from '../core/EventBus.js';
import { ClawRig } from './ClawRig.js';
import { CLAW_TYPES, clawBottomOffset, openFootprint } from './clawTypes.js';

/** Play sequence states, in order. */
export const ClawState = Object.freeze({
  READY: 'ready',
  MOVING: 'moving',
  DROPPING: 'dropping',
  SETTLING: 'settling',
  CLOSING: 'closing',
  LIFTING: 'lifting',
  HOLDING: 'holding',
  RETURNING: 'returning',
  RELEASING: 'releasing',
  RESETTING: 'resetting',
});

/**
 * Drives the crane through one play: free XY movement → drop → grab → lift →
 * return to the chute → release. Owns the gantry kinematics (with
 * acceleration, so the hanging claw sways like a real one) and the winch.
 * Physics of the claw itself lives in ClawRig.
 */
export class ClawController {
  /**
   * @param {object} deps
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} deps.physics
   * @param {import('../core/EventBus.js').EventBus} [deps.bus]
   * @param {object} deps.settings live settings object
   * @param {{x:number,z:number}} deps.home gantry home (above the chute)
   */
  constructor({ physics, bus, settings, home }) {
    this.physics = physics;
    this.bus = bus;
    this.settings = settings;
    this.homeRequest = { ...home };
    this.pos = { ...this.home };
    this.vel = { x: 0, z: 0 };
    this.winchY = CRANE.winchTopY;
    this.stick = { x: 0, z: 0 };
    this.dropRequested = false;
    this.state = ClawState.READY;
    this.stateTime = 0;
    this.timeLeft = 0;
    this.rig = null;
    this.rebuildRig();
    this.unhook = physics.addPreStep((dt) => this.update(dt));
  }

  /** (Re)create the physical claw, e.g. after a claw type change. Only when idle. */
  rebuildRig() {
    if (this.rig) this.rig.destroy();
    this.pos = this.clampToBounds(this.pos); // another claw type may have a wider open span
    this.rig = new ClawRig(this.physics, this.settings.clawType, {
      ropeLength: this.settings.ropeLength,
      position: { x: this.pos.x, y: this.winchY, z: this.pos.z },
    });
    this.rig.setArms('rest', this.settings.gripTorque);
    this.onRigChanged?.(this.rig);
  }

  get isIdle() { return this.state === ClawState.READY; }
  get isPlayerControllable() {
    return this.state === ClawState.READY || this.state === ClawState.MOVING;
  }

  setHome(home) {
    this.homeRequest = { ...home };
  }

  /** Teleport the gantry home (stage reload). */
  resetToHome() {
    this.pos = { x: this.home.x, z: this.home.z };
    this.vel = { x: 0, z: 0 };
    this.winchY = CRANE.winchTopY;
    this.rebuildRig();
    this.setState(ClawState.READY);
  }

  /** Joystick input in world axes, each in [-1, 1]. */
  setStick(x, z) {
    this.stick.x = clamp(x, -1, 1);
    this.stick.z = clamp(z, -1, 1);
  }

  requestDrop() {
    if (this.isPlayerControllable) this.dropRequested = true;
  }

  /**
   * Gantry travel limits. Like a real machine, travel stops where the open
   * claw just clears the glass (derived from the claw's geometry), so the
   * toes never press against the walls during a drop.
   */
  bounds() {
    const fp = openFootprint(CLAW_TYPES[this.settings.clawType] || this.rig.type);
    const mx = Math.max(CRANE.marginX, fp.hx + CRANE.wallClearance);
    const mz = Math.max(CRANE.marginZ, fp.hz + CRANE.wallClearance);
    return {
      x0: -CABINET.width / 2 + mx,
      x1: CABINET.width / 2 - mx,
      z0: -CABINET.depth / 2 + mz,
      z1: CABINET.depth / 2 - mz,
    };
  }

  /** Clamp a point into the travel limits. */
  clampToBounds(p) {
    const b = this.bounds();
    return { x: clamp(p.x, b.x0, b.x1), z: clamp(p.z, b.z0, b.z1) };
  }

  /** Home (above the chute) within the travel limits of the current claw. */
  get home() { return this.clampToBounds(this.homeRequest); }

  /** Lowest winch height: lets the toes reach slightly below the floor level. */
  minWinchY() {
    const t = this.rig.type;
    return this.rig.ropeLength + t.head.halfHeight * 2 + clawBottomOffset(t) - 0.02;
  }

  setState(next) {
    const prev = this.state;
    this.state = next;
    this.stateTime = 0;
    this.onEnter(next);
    this.bus?.emit(Events.CLAW_STATE, { state: next, prev });
  }

  onEnter(state) {
    const s = this.settings;
    switch (state) {
      case ClawState.MOVING:
        this.timeLeft = s.timeLimit;
        this.bus?.emit(Events.PLAY_STARTED, {});
        break;
      case ClawState.DROPPING:
        this.vel = { x: 0, z: 0 };
        this.rig.setArms('open', s.gripTorque);
        break;
      case ClawState.CLOSING:
        this.rig.setArms('closed', s.gripTorque);
        break;
      case ClawState.HOLDING:
        // Many real machines reduce arm power once the claw reaches the top.
        this.rig.setGripTorque(s.gripTorque * s.postLiftRatio);
        break;
      case ClawState.RELEASING:
        this.rig.setArms('open', s.gripTorque);
        break;
      case ClawState.RESETTING:
        this.rig.setArms('rest', s.gripTorque);
        break;
      case ClawState.READY:
        this.dropRequested = false;
        break;
      default:
        break;
    }
  }

  update(dt) {
    this.stateTime += dt;
    switch (this.state) {
      case ClawState.READY:
        if (Math.hypot(this.stick.x, this.stick.z) > 0.05 || this.dropRequested) {
          this.setState(ClawState.MOVING);
        }
        break;
      case ClawState.MOVING: this.updateMoving(dt); break;
      case ClawState.DROPPING: this.updateDropping(dt); break;
      case ClawState.SETTLING:
        if (this.stateTime >= CRANE.settleTime) this.setState(ClawState.CLOSING);
        break;
      case ClawState.CLOSING:
        if (this.stateTime >= CRANE.closeTime) this.setState(ClawState.LIFTING);
        break;
      case ClawState.LIFTING:
        this.winchY = Math.min(CRANE.winchTopY, this.winchY + CRANE.liftSpeed * dt);
        if (this.winchY >= CRANE.winchTopY) this.setState(ClawState.HOLDING);
        break;
      case ClawState.HOLDING:
        if (this.stateTime >= CRANE.liftHoldTime) this.setState(ClawState.RETURNING);
        break;
      case ClawState.RETURNING: this.updateReturning(dt); break;
      case ClawState.RELEASING:
        if (this.stateTime >= CRANE.releaseTime) this.setState(ClawState.RESETTING);
        break;
      case ClawState.RESETTING:
        if (this.stateTime >= 0.6) {
          this.bus?.emit(Events.PLAY_FINISHED, {});
          this.setState(ClawState.READY);
        }
        break;
      default:
        break;
    }
    this.rig.moveWinch(this.pos.x, this.winchY, this.pos.z);
  }

  updateMoving(dt) {
    const limit = this.settings.timeLimit;
    if (limit > 0) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      this.bus?.emit(Events.CLAW_TIMER, { remaining: this.timeLeft, limit });
    }
    const target = { x: this.stick.x * CRANE.moveSpeed, z: this.stick.z * CRANE.moveSpeed };
    this.integrateGantry(target, dt);
    if (this.dropRequested || (limit > 0 && this.timeLeft <= 0)) {
      this.dropRequested = false;
      this.setState(ClawState.DROPPING);
    }
  }

  updateDropping(dt) {
    this.winchY -= CRANE.dropSpeed * dt;
    // Landing = the rope goes slack, i.e. the head is held back by something.
    // Checking the head's sink speed as well reacts as fast as a real slack switch.
    const vy = this.rig.head.linvel().y;
    const resisted = vy > -CRANE.dropSpeed * 0.35;
    const landed = this.stateTime > 0.2 && (this.rig.ropeSlack() > CRANE.slackTolerance || resisted);
    if (landed) this.bus?.emit(Events.CLAW_CONTACT, {});
    if (landed || this.winchY <= this.minWinchY()) {
      this.winchY = Math.max(this.winchY, this.minWinchY());
      this.setState(ClawState.SETTLING);
    }
  }

  updateReturning(dt) {
    const dx = this.home.x - this.pos.x;
    const dz = this.home.z - this.pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.002 && Math.hypot(this.vel.x, this.vel.z) < 0.01) {
      this.pos = { x: this.home.x, z: this.home.z };
      this.vel = { x: 0, z: 0 };
      this.setState(ClawState.RELEASING);
      return;
    }
    // Trapezoidal profile: accelerate, cruise, decelerate to stop exactly at home.
    const speed = Math.min(CRANE.returnSpeed, Math.sqrt(2 * CRANE.moveAccel * dist));
    const target = dist > 1e-6 ? { x: (dx / dist) * speed, z: (dz / dist) * speed } : { x: 0, z: 0 };
    this.integrateGantry(target, dt);
    // Avoid overshoot from discrete steps.
    if (Math.hypot(this.home.x - this.pos.x, this.home.z - this.pos.z) > dist && dist < 0.01) {
      this.pos = { x: this.home.x, z: this.home.z };
    }
  }

  /** Accelerate the gantry toward a target velocity and keep it in bounds. */
  integrateGantry(targetVel, dt) {
    const maxDv = CRANE.moveAccel * dt;
    for (const k of ['x', 'z']) {
      const dv = clamp(targetVel[k] - this.vel[k], -maxDv, maxDv);
      this.vel[k] += dv;
      this.pos[k] += this.vel[k] * dt;
    }
    const b = this.bounds();
    if (this.pos.x < b.x0 || this.pos.x > b.x1) { this.pos.x = clamp(this.pos.x, b.x0, b.x1); this.vel.x = 0; }
    if (this.pos.z < b.z0 || this.pos.z > b.z1) { this.pos.z = clamp(this.pos.z, b.z0, b.z1); this.vel.z = 0; }
  }

  destroy() {
    this.unhook();
    this.rig.destroy();
  }
}
