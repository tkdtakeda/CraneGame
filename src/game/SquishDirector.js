import { ClawState } from '../claw/ClawController.js';
import { openFootprint, clawBottomOffset } from '../claw/clawTypes.js';

/**
 * Decides which squishy parts are soft right now (prizes/squish.js).
 *
 * Soft bodies are realistic but cost several times a rigid body once a pile
 * is awake, so a part is soft only while the claw is working near it: from
 * the drop until the claw has gone and the part has come to rest again.
 * Everywhere else it is the rigid collider of the same shape.
 */
const ENGAGED = new Set([
  ClawState.DROPPING, ClawState.SETTLING, ClawState.CLOSING, ClawState.LIFTING,
  ClawState.HOLDING, ClawState.RETURNING, ClawState.RELEASING,
]);

export const SQUISH_DIRECTOR = Object.freeze({
  margin: 0.03,      // m added to the claw's reach (sideways) and above the part's top:
                     // the director looks every few steps, so it must switch before contact
  restSpeed: 0.01,   // m/s: below this the part counts as at rest
  restTime: 1.0,     // s the part must stay quiet (and the claw away) before going rigid
  maxAway: 3.0,      // s after the claw left: rigid again even if it is still moving
  period: 6,         // evaluate every n physics steps (20 Hz at 120 Hz)
});

export class SquishDirector {
  constructor({ physics, prizes, claw, config = SQUISH_DIRECTOR }) {
    this.prizes = prizes;
    this.claw = claw;
    this.cfg = config;
    this.physics = physics;
    this.tick = 0;
    this.type = null; // claw type the reach below was measured for
    this.toSleep = [];
    this.watch = new WeakMap(); // prize → { away: since when the claw left, quiet: since when it is still }
    this.unhook = physics.addPostStep(() => this.update());
  }

  /**
   * Could the claw touch this part soon? Its open arms must reach it sideways
   * and its toes must be down to (nearly) the part's top. A claw passing high
   * above the pile, or working on the far side, leaves the part rigid.
   */
  near(skin) {
    if (!ENGAGED.has(this.claw.state)) return false;
    const rig = this.claw.rig;
    if (rig.type !== this.type) {
      this.type = rig.type;
      const fp = openFootprint(rig.type);
      this.reach = Math.hypot(fp.hx, fp.hz);
      this.bottom = clawBottomOffset(rig.type);
    }
    const h = rig.headPosition();
    const c = skin.centre();
    const m = this.cfg.margin;
    return Math.hypot(h.x - c.x, h.z - c.z) < this.reach + skin.radius + m
      && h.y - this.bottom < c.y + skin.radius + m;
  }

  update() {
    // Re-enabled colliders wake their body during the next step, so the
    // prizes relaxed last step are put to sleep now.
    for (const prize of this.toSleep) for (const { body } of prize.parts) this.hush(body);
    this.toSleep = [];
    if (++this.tick % this.cfg.period) return;
    const now = this.physics.time;
    for (const prize of this.prizes.prizes) {
      if (!prize.squish.length) continue;
      const near = prize.squish.filter((skin) => this.near(skin));
      if (near.length) {
        this.watch.delete(prize);
        near.forEach((skin) => skin.activate());
        continue;
      }
      const soft = prize.squish.filter((skin) => skin.active);
      if (!soft.length) continue;
      const w = this.watch.get(prize) || { away: now, quiet: null };
      this.watch.set(prize, w);
      w.quiet = soft.every((skin) => skin.speed() <= this.cfg.restSpeed) ? (w.quiet ?? now) : null;
      if (w.quiet !== null && now - w.quiet >= this.cfg.restTime) this.relax(prize, soft, true);
      // Still shifting long after the claw left (a pile can creep for a while):
      // let it carry on as a rigid prize rather than keep paying for the soft one.
      else if (now - w.away >= this.cfg.maxAway) this.relax(prize, soft, false);
    }
  }

  /**
   * Back to rigid, all of a prize's parts at once. The prize is left asleep
   * where the stuffing put it: a rigid round part would otherwise roll off the
   * flat patch it was resting on (real stuffing has rolling resistance, a
   * rigid collider has none) until something touches it again.
   */
  relax(prize, soft, atRest) {
    this.watch.delete(prize);
    soft.forEach((skin) => skin.deactivate());
    if (!atRest) return;
    for (const { body } of prize.parts) this.hush(body);
    this.toSleep.push(prize);
  }

  hush(body) {
    body.setLinvel({ x: 0, y: 0, z: 0 }, false);
    body.setAngvel({ x: 0, y: 0, z: 0 }, false);
    body.sleep();
  }

  /** Every soft part currently simulated (for tests and diagnostics). */
  activeCount() {
    return this.prizes.prizes.reduce((n, p) => n + p.squish.filter((s) => s.active).length, 0);
  }

  dispose() { this.unhook(); }
}
