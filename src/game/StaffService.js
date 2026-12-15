import { Events } from '../core/EventBus.js';
import { GROUP, groups } from '../config/machine.js';
import { inRect } from '../core/MathUtil.js';

/**
 * How far (m) a prize centre may sit outside the claw's travel before it
 * counts as stuck. The open toes reach ~13 cm beyond the head axis, so a
 * prize up to about half that far out can still be pulled in by a toe.
 */
const OUT_OF_REACH = 0.07;
const MAX_FOLLOW_UPS = 3;
/** Below this speed (m/s) a prize counts as settled for the staff's second look. */
const STILL_SPEED = 0.01;
/** Inset (m) from the travel limits where the staff puts a prize back. */
const PLACE_INSET = 0.03;
/** Clearance (m) kept from a chute when placing. */
const CHUTE_CLEARANCE = 0.06;
const QUERY_GROUPS = groups(0xffff, GROUP.STATIC | GROUP.PRIZE);

/**
 * "店員さんを呼ぶ": like arcade staff, puts prizes that can no longer be
 * played back into the claw's reach. A prize counts as stuck when its centre
 * is clearly outside the claw's travel (pushed against the glass) or when it
 * rests on top of a chute guard. Only stuck prizes are moved, so this never
 * makes a fair prize easier — it keeps "nothing is impossible" true.
 */
export class StaffService {
  /**
   * @param {object} deps
   * @param {import('../physics/PhysicsWorld.js').PhysicsWorld} deps.physics
   * @param {import('../prizes/PrizeManager.js').PrizeManager} deps.prizes
   * @param {import('../claw/ClawController.js').ClawController} deps.claw
   * @param {import('../core/EventBus.js').EventBus} deps.bus
   */
  constructor({ physics, prizes, claw, bus }) {
    this.physics = physics;
    this.prizes = prizes;
    this.claw = claw;
    this.bus = bus;
    this.layout = null;
    this.followUp = null; // { at, attempt } — the staff looks over the floor again
    physics.addPostStep(() => this.checkFollowUp());
  }

  setLayout(layout) { this.layout = layout; }

  /** Why a prize needs the staff, or null. */
  stuckReason(prize) {
    if (prize.won || !this.layout) return null;
    const p = prize.position();
    const b = this.claw.bounds();
    // Long prizes (pillows, lying seals) reach further in than their centre suggests.
    const radius = prize.type.radius ? prize.type.radius(prize.variant) : 0.06;
    const slack = OUT_OF_REACH + Math.max(0, radius - 0.07) * 0.7;
    if (p.x < b.x0 - slack || p.x > b.x1 + slack || p.z < b.z0 - slack || p.z > b.z1 + slack) {
      return 'wall';
    }
    for (const g of this.layout.guards || []) {
      const over = p.x > g.x0 - 0.02 && p.x < g.x1 + 0.02 && p.z > g.z0 - 0.02 && p.z < g.z1 + 0.02;
      if (over && p.y > g.h * 0.6) return 'guard';
    }
    return null;
  }

  findStuck() {
    return this.prizes.prizes.filter((p) => this.stuckReason(p));
  }

  /**
   * Setting up the machine (after a stage loads): quietly put back any prize
   * that rolled out of reach while the pile settled. Returns how many moved.
   */
  tidy() {
    const stuck = this.findStuck();
    // A fresh pile is still settling: look again once it is still, even if all is fine now.
    if (stuck.length) this.place(stuck, 0); else this.scheduleLook(0);
    return stuck.length;
  }

  /**
   * Put every stuck prize back within reach. Returns how many were moved.
   * Only while the claw is idle (the staff never reaches in during a play).
   */
  call() {
    if (!this.claw.isIdle) {
      this.bus.emit(Events.TOAST, { message: 'プレイ中は呼べません。終わってから呼んでください', iconName: 'hand', type: 'warn' });
      return 0;
    }
    const stuck = this.findStuck();
    if (stuck.length === 0) {
      this.bus.emit(Events.TOAST, { message: '置き直しが必要な景品はありません', iconName: 'circle-check' });
      return 0;
    }
    this.place(stuck, 0);
    this.bus.emit(Events.TOAST, {
      message: `店員さんが ${stuck.length} 個を取れる位置に置き直しました`, iconName: 'bell-concierge', type: 'success',
    });
    this.bus.emit(Events.STAFF_CALLED, { moved: stuck.length });
    return stuck.length;
  }

  /**
   * Put prizes back within reach. Like real staff, they look again once
   * things have settled and fix any that rolled (or were knocked) out of
   * reach (up to 3 times, moving further toward the middle each time).
   */
  place(list, attempt) {
    // Note where each was, then lift them all out so drop-off spots are measured on the remaining pile.
    const from = new Map(list.map((prize) => [prize, prize.position()]));
    list.forEach((prize, i) => prize.teleport(0, 1.5 + i * 0.3, 0));
    for (const prize of list) {
      const spot = this.dropOffSpot(from.get(prize), attempt);
      const radius = prize.type.radius ? prize.type.radius(prize.variant) : 0.06;
      prize.teleport(spot.x, spot.top + Math.min(radius, 0.08) + 0.03, spot.z);
    }
    this.scheduleLook(attempt);
  }

  /** Come back to check the floor once things have settled. */
  scheduleLook(attempt) {
    const t = this.physics.time;
    this.followUp = attempt < MAX_FOLLOW_UPS ? { at: t + 1.5, until: t + 6, attempt: attempt + 1 } : null;
  }

  checkFollowUp() {
    const f = this.followUp;
    if (!f || this.physics.time < f.at) return;
    if (!this.claw.isIdle) { this.followUp = null; return; } // a play started: leave the pile as it is
    // Wait until the floor is still (something may still be rolling), but not forever.
    if (this.physics.time < f.until && this.anyMoving()) { f.at = this.physics.time + 0.5; return; }
    this.followUp = null;
    // Look at the whole floor: placing one prize can knock another out of reach.
    const again = this.findStuck();
    if (again.length) this.place(again, f.attempt);
  }

  /** Is any prize still moving noticeably (rolling, sliding, settling)? */
  anyMoving() {
    return this.prizes.prizes.some((p) => {
      if (p.won) return false;
      const v = p.core.linvel();
      return Math.hypot(v.x, v.y, v.z) > STILL_SPEED;
    });
  }

  /**
   * Where to put a prize back: near where it was, inside the travel limits,
   * clear of the chutes, preferring the lowest spot of the pile along the way
   * to the middle so it settles instead of rolling back to the wall.
   */
  dropOffSpot(p, attempt = 0) {
    const b = this.claw.bounds();
    const cx = (b.x0 + b.x1) / 2, cz = (b.z0 + b.z1) / 2;
    const near = this.awayFromChutes({
      x: Math.min(b.x1 - PLACE_INSET, Math.max(b.x0 + PLACE_INSET, p.x)),
      z: Math.min(b.z1 - PLACE_INSET, Math.max(b.z0 + PLACE_INSET, p.z)),
    }, b);
    let best = null;
    const start = attempt * 0.3; // later attempts move further toward the middle
    for (const f of [0, 0.2, 0.4, 0.6].map((v) => Math.min(0.9, v + start))) {
      const c = this.awayFromChutes({ x: near.x + (cx - near.x) * f, z: near.z + (cz - near.z) * f }, b);
      const top = this.physics.raycastDown(c.x, 1.0, c.z, 1.2, QUERY_GROUPS) ?? 0;
      // Lower is better; a small penalty keeps it close to where it was.
      const score = top + f * 0.03;
      if (!best || score < best.score) best = { ...c, top, score };
    }
    return best;
  }

  /** Move a point out of any chute (plus clearance) while staying inside the travel limits. */
  awayFromChutes(pt, b) {
    let { x, z } = pt;
    for (const zone of this.layout.dropZones) {
      const grown = { x0: zone.x0 - CHUTE_CLEARANCE, x1: zone.x1 + CHUTE_CLEARANCE, z0: zone.z0 - CHUTE_CLEARANCE, z1: zone.z1 + CHUTE_CLEARANCE };
      if (!inRect(grown, x, z)) continue;
      const options = [{ x: grown.x1, z }, { x: grown.x0, z }, { x, z: grown.z0 }, { x, z: grown.z1 }]
        .filter((o) => o.x >= b.x0 && o.x <= b.x1 && o.z >= b.z0 && o.z <= b.z1);
      const best = options.sort((a, c) => Math.hypot(a.x - x, a.z - z) - Math.hypot(c.x - x, c.z - z))[0];
      if (best) ({ x, z } = best);
    }
    return { x, z };
  }
}
