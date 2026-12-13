/**
 * Swing test: after a pile settles, every dangling part (limbs, ball chains)
 * must come to rest relative to its body (gravity + joint friction damp it).
 * Also checks a prize held in a still claw. Usage: node tools/swing-test.mjs [seed]
 */
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CabinetPhysics } from '../src/machine/CabinetPhysics.js';
import { PrizeManager } from '../src/prizes/PrizeManager.js';
import { EventBus } from '../src/core/EventBus.js';
import { STAGE_PRESETS } from '../src/stages/stagePresets.js';
import { PrizeRegistry } from '../src/prizes/PrizeRegistry.js';
import { quatFromEuler } from '../src/core/MathUtil.js';

const rel = (a, b) => {
  const va = a.linvel(), vb = b.linvel();
  return Math.hypot(va.x - vb.x, va.y - vb.y, va.z - vb.z);
};

function worstParts(prizes, n = 6) {
  const rows = [];
  for (const p of prizes.prizes) {
    for (const { key, body } of p.parts) {
      if (body === p.core) continue;
      rows.push({ name: `${p.label}.${key}`, v: rel(body, p.core), sleeping: body.isSleeping() });
    }
  }
  return rows.sort((a, b) => b.v - a.v).slice(0, n);
}

async function pileTest(seed) {
  const physics = await PhysicsWorld.create();
  const stage = STAGE_PRESETS.pile;
  new CabinetPhysics(physics, stage.layout);
  const prizes = new PrizeManager({ physics, bus: new EventBus() });
  prizes.setLayout(stage.layout);
  prizes.populate(stage, { seed });
  let fail = false;
  for (const t of [3, 6, 10, 15]) {
    while (physics.time < t) physics.stepOnce();
    const w = worstParts(prizes);
    console.log(`t=${t}s worst: ` + w.map((r) => `${r.name}=${(r.v * 1000).toFixed(1)}mm/s${r.sleeping ? '(z)' : ''}`).join(', '));
    if (t >= 10 && w[0].v > 0.005) fail = true;
  }
  return fail;
}

/** One prize hung from a fixed point by its ball chain (like a held tag): swing must decay. */
async function hangTest() {
  let fail = false;
  for (const { ref } of PrizeRegistry.catalog()) {
    const physics = await PhysicsWorld.create();
    const prizes = new PrizeManager({ physics, bus: new EventBus() });
    const p = prizes.spawn(ref, { position: { x: 0, y: 0.4, z: 0 }, rotation: quatFromEuler(0.5, 0, 0.4) });
    // Pin the core in the air and give the dangling parts a kick, then measure decay.
    p.core.setBodyType(2, true); // KinematicPositionBased
    for (const { body } of p.parts) if (body !== p.core) body.setLinvel({ x: 0.3, y: 0, z: 0.2 }, true);
    const v0 = Math.max(0, ...p.parts.filter((x) => x.body !== p.core).map((x) => rel(x.body, p.core)));
    if (v0 === 0) continue;
    let t2 = 0, t4 = 0;
    while (physics.time < 4) {
      physics.stepOnce();
      if (!t2 && physics.time >= 2) t2 = Math.max(...p.parts.filter((x) => x.body !== p.core).map((x) => rel(x.body, p.core)));
    }
    t4 = Math.max(...p.parts.filter((x) => x.body !== p.core).map((x) => rel(x.body, p.core)));
    const ok = t4 < 0.005;
    if (!ok) fail = true;
    console.log(`${ref.padEnd(22)} kick=${(v0 * 1000).toFixed(0)} @2s=${(t2 * 1000).toFixed(1)} @4s=${(t4 * 1000).toFixed(2)} mm/s ${ok ? 'ok' : 'STILL SWINGING'}`);
  }
  return fail;
}

const mode = process.argv[2] || 'all';
let fail = false;
if (mode === 'all' || mode === 'pile') fail = (await pileTest(Number(process.argv[3]) || 1201)) || fail;
if (mode === 'all' || mode === 'hang') fail = (await hangTest()) || fail;
console.log(fail ? 'RESULT: FAIL' : 'RESULT: OK');
