import RAPIER from '@dimforge/rapier3d-compat';
import { PHYSICS } from '../config/machine.js';

/**
 * Thin wrapper around the Rapier world.
 * - Owns the fixed-timestep accumulator.
 * - Lets other systems hook into every sub-step (claw controller, prize
 *   manager) without knowing about Rapier stepping details.
 */
export class PhysicsWorld {
  /** Rapier ships its WebAssembly inlined; init() must run once before use. */
  static async create() {
    await RAPIER.init();
    return new PhysicsWorld();
  }

  constructor() {
    this.R = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: PHYSICS.gravity, z: 0 });
    this.world.timestep = PHYSICS.dt;
    this.world.integrationParameters.numSolverIterations = PHYSICS.solverIterations;
    this.world.integrationParameters.numInternalPgsIterations = PHYSICS.internalPgsIterations;
    this.accumulator = 0;
    /** @type {Set<(dt:number)=>void>} called before each fixed step */
    this.preStepHooks = new Set();
    /** @type {Set<(dt:number)=>void>} called after each fixed step */
    this.postStepHooks = new Set();
    this.time = 0;
    /**
     * Bodies of one object that must not touch each other (a squishy skin
     * against its own stuffing and limbs). Only colliders flagged with
     * FILTER_CONTACT_PAIRS ask; everything else collides as usual.
     * @type {Map<number, number>} body handle → owner id
     */
    this.selfGroup = new Map();
    // Rapier only runs the hooks when the step also gets an event queue.
    this.eventQueue = new RAPIER.EventQueue(false);
    this.hooks = {
      filterContactPair: (c1, c2, b1, b2) => {
        const o = this.selfGroup.get(b1);
        return o !== undefined && o === this.selfGroup.get(b2) ? null : RAPIER.SolverFlags.COMPUTE_IMPULSE;
      },
      filterIntersectionPair: () => true,
    };
  }

  /** Mark bodies as one object that never collides with itself. */
  setSelfGroup(bodies, ownerId) {
    for (const b of bodies) this.selfGroup.set(b.handle, ownerId);
  }

  clearSelfGroup(bodies) {
    for (const b of bodies) this.selfGroup.delete(b.handle);
  }

  addPreStep(fn) { this.preStepHooks.add(fn); return () => this.preStepHooks.delete(fn); }
  addPostStep(fn) { this.postStepHooks.add(fn); return () => this.postStepHooks.delete(fn); }

  /** Advance by real elapsed time using fixed sub-steps. Returns steps taken. */
  update(frameDt) {
    this.accumulator += Math.min(frameDt, PHYSICS.dt * PHYSICS.maxSubSteps);
    let steps = 0;
    while (this.accumulator >= PHYSICS.dt) {
      this.stepOnce();
      this.accumulator -= PHYSICS.dt;
      steps++;
    }
    return steps;
  }

  /** One fixed step including hooks. */
  stepOnce() {
    const dt = PHYSICS.dt;
    for (const fn of this.preStepHooks) fn(dt);
    this.world.step(this.eventQueue, this.hooks);
    this.eventQueue.clear();
    this.time += dt;
    for (const fn of this.postStepHooks) fn(dt);
  }

  /** Run many steps synchronously (used to let a fresh pile settle). */
  simulate(seconds) {
    const n = Math.ceil(seconds / PHYSICS.dt);
    for (let i = 0; i < n; i++) this.stepOnce();
  }

  createBody(desc) { return this.world.createRigidBody(desc); }
  createCollider(desc, body) { return this.world.createCollider(desc, body); }
  createJoint(data, b1, b2) { return this.world.createImpulseJoint(data, b1, b2, true); }

  createSoftBody(desc) { return this.world.createSoftBody(desc); }
  addSoftBodyCluster(sb, particles) { return this.world.addSoftBodyCluster(sb, particles); }

  removeSoftBody(sb) {
    if (sb && sb.isValid()) this.world.removeSoftBody(sb);
  }

  removeBody(body) {
    if (body && this.world.getRigidBody(body.handle)) this.world.removeRigidBody(body);
  }

  removeJoint(joint) {
    if (joint && this.world.getImpulseJoint(joint.handle)) this.world.removeImpulseJoint(joint, true);
  }

  /** Cast a ray straight down; returns hit height or null. */
  raycastDown(x, y, z, maxDist, filterGroups) {
    const ray = new RAPIER.Ray({ x, y, z }, { x: 0, y: -1, z: 0 });
    const hit = this.world.castRay(ray, maxDist, true, undefined, filterGroups);
    return hit ? y - hit.timeOfImpact : null;
  }
}
