import { CABINET } from '../config/machine.js';
import { Events } from '../core/EventBus.js';
import { Random } from '../core/Random.js';
import { inRect, quatFromEuler } from '../core/MathUtil.js';
import { Prize, PrizeBuilder } from './Prize.js';
import { PrizeRegistry } from './PrizeRegistry.js';

const WIN_DEPTH = -0.06;     // core below this height = has dropped through the floor
const REMOVE_DELAY = 2.5;    // seconds a won prize stays visible in the pit

/**
 * Owns all prize instances: spawning (random piles or explicit placement),
 * settling, win detection, escape recovery and removal.
 */
export class PrizeManager {
  constructor({ physics, bus }) {
    this.physics = physics;
    this.bus = bus;
    /** @type {Prize[]} */
    this.prizes = [];
    this.layout = null;
    this.scoring = false;
    /** Listeners for view sync (renderer adds/removes meshes). */
    this.onAdded = new Set();
    this.onRemoved = new Set();
    this.unhook = physics.addPostStep(() => this.check());
  }

  setLayout(layout) {
    this.layout = layout;
  }

  /** Create a single prize. pose: {position:{x,y,z}, rotation:quat} */
  spawn(ref, pose, source = 'sample') {
    const { kind, variant } = PrizeRegistry.resolve(ref);
    const prize = new Prize({ type: kind, variant, source });
    kind.build(new PrizeBuilder(this.physics, pose), prize);
    this.prizes.push(prize);
    for (const fn of this.onAdded) fn(prize);
    return prize;
  }

  /**
   * Populate from a stage definition: explicit placements first, then a
   * random pile filling the spawn area.
   */
  populate(stage, { seed, source = 'sample' } = {}) {
    const rng = new Random(seed ?? stage.seed ?? Date.now());
    for (const p of stage.placements || []) {
      this.spawn(p.ref, {
        position: { x: p.x, y: p.y, z: p.z },
        rotation: quatFromEuler(p.rx || 0, p.ry || 0, p.rz || 0),
      }, source);
    }
    if (stage.pile) this.spawnPile(stage.pile, rng, source);
    this.emitChanged();
  }

  spawnPile(pile, rng, source) {
    const refs = [];
    for (const item of pile.items) for (let i = 0; i < item.count; i++) refs.push(item.ref);
    // Shuffle so the pile mixes kinds.
    for (let i = refs.length - 1; i > 0; i--) {
      const j = Math.floor(rng.next() * (i + 1));
      [refs[i], refs[j]] = [refs[j], refs[i]];
    }
    const area = pile.area;
    const cell = pile.cell ?? 0.14;
    const cols = Math.max(1, Math.floor((area.x1 - area.x0) / cell));
    const rows = Math.max(1, Math.floor((area.z1 - area.z0) / cell));
    const cells = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = area.x0 + (c + 0.5) * ((area.x1 - area.x0) / cols);
        const z = area.z0 + (r + 0.5) * ((area.z1 - area.z0) / rows);
        const blocked = this.layout.dropZones.some((h) =>
          inRect({ x0: h.x0 - cell * 0.6, x1: h.x1 + cell * 0.6, z0: h.z0 - cell * 0.6, z1: h.z1 + cell * 0.6 }, x, z));
        if (!blocked) cells.push({ x, z });
      }
    }
    if (cells.length === 0) return;
    refs.forEach((ref, i) => {
      const cellPos = cells[i % cells.length];
      const layer = Math.floor(i / cells.length);
      const lying = rng.next() < (pile.lyingRatio ?? 0.35);
      const pose = {
        position: {
          x: cellPos.x + rng.range(-0.015, 0.015),
          y: 0.09 + layer * 0.15,
          z: cellPos.z + rng.range(-0.015, 0.015),
        },
        rotation: quatFromEuler(lying ? rng.pick([-1.4, 1.4]) : rng.range(-0.2, 0.2), rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2)),
      };
      this.spawn(ref, pose, source);
    });
  }

  /** Let the pile come to rest without scoring (async chunks keep the UI alive). */
  async settle(seconds = 3, onProgress) {
    this.scoring = false;
    const chunk = 0.25;
    for (let t = 0; t < seconds; t += chunk) {
      this.physics.simulate(chunk);
      onProgress?.(Math.min(1, (t + chunk) / seconds));
      await new Promise((r) => setTimeout(r, 0));
    }
    this.scoring = true;
  }

  /** Per-step check: wins, escapes and delayed removal. */
  check() {
    if (!this.layout) return;
    const now = this.physics.time;
    const hw = CABINET.width / 2 + 0.05, hd = CABINET.depth / 2 + 0.05;
    for (const prize of [...this.prizes]) {
      if (prize.won) {
        if (now - prize.wonAt > REMOVE_DELAY) this.remove(prize);
        continue;
      }
      const p = prize.position();
      const escaped = Math.abs(p.x) > hw || Math.abs(p.z) > hd || !Number.isFinite(p.y);
      if (p.y < WIN_DEPTH || escaped) {
        const overHole = this.layout.dropZones.some((h) => inRect(h, p.x, p.z));
        if (overHole && this.scoring && !escaped) {
          prize.won = true;
          prize.wonAt = now;
          this.bus?.emit(Events.PRIZE_WON, { prize });
        } else {
          // Never lose a prize to a glitch or settling: put it back on the pile.
          const area = this.layout.recoverPoint || { x: 0.1, z: -0.1 };
          prize.teleport(area.x, 0.35, area.z);
        }
      }
    }
  }

  remove(prize) {
    const i = this.prizes.indexOf(prize);
    if (i >= 0) this.prizes.splice(i, 1);
    for (const fn of this.onRemoved) fn(prize);
    prize.destroy(this.physics);
    this.emitChanged();
  }

  /** Remove prizes matching a predicate (e.g. all samples). Returns count. */
  removeWhere(pred) {
    const targets = this.prizes.filter(pred);
    for (const p of targets) this.remove(p);
    return targets.length;
  }

  clearAll() { return this.removeWhere(() => true); }
  clearSamples() { return this.removeWhere((p) => p.source === 'sample'); }

  countBySource(source) {
    return this.prizes.filter((p) => !p.won && p.source === source).length;
  }

  emitChanged() {
    this.bus?.emit(Events.PRIZES_CHANGED, { count: this.prizes.filter((p) => !p.won).length });
  }

  destroy() {
    this.unhook();
    this.clearAll();
  }
}
