/**
 * Soft-body (squishy plush) checks, headless with the real physics:
 *  1. each squishy prize settles, keeps its volume and falls asleep;
 *  2. a teleport (staff call, escape recovery) leaves it intact;
 *  3. it switches rigid ⇄ soft without jumping (game/SquishDirector.js);
 *  4. several random piles, every squishy part soft, settle without a soft body blowing up.
 * Usage: npm run test:squish
 */
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CabinetPhysics } from '../src/machine/CabinetPhysics.js';
import { PrizeManager } from '../src/prizes/PrizeManager.js';
import { PrizeRegistry } from '../src/prizes/PrizeRegistry.js';
import { EventBus } from '../src/core/EventBus.js';
import { STAGE_PRESETS } from '../src/stages/stagePresets.js';
import { quatFromEuler } from '../src/core/MathUtil.js';
import { SquishDirector } from '../src/game/SquishDirector.js';
import { CLAW_TYPES } from '../src/claw/clawTypes.js';

let failed = 0;
const fail = (msg) => { failed++; console.log('  FAIL', msg); };
const finite = (p) => p.squish.every((s) => s.positions().every(Number.isFinite));

async function env(stageId) {
  const physics = await PhysicsWorld.create();
  const stage = STAGE_PRESETS[stageId];
  new CabinetPhysics(physics, stage.layout);
  const prizes = new PrizeManager({ physics, bus: new EventBus() });
  prizes.setLayout(stage.layout);
  // A stand-in claw: idle until a test puts it to work above `head`.
  const claw = { state: 'ready', head: { x: 0, y: 0.15, z: 0 } };
  claw.rig = { type: CLAW_TYPES.tri, headPosition: () => claw.head };
  const director = new SquishDirector({ physics, prizes, claw });
  return { physics, stage, prizes, claw, director };
}

// Which catalog items are squishy (spawn each once to find out).
const squishy = [];
{
  const { prizes } = await env('tags');
  for (const { ref } of PrizeRegistry.catalog()) {
    const p = prizes.spawn(ref, { position: { x: 0, y: 0.2, z: 0 }, rotation: quatFromEuler(0, 0, 0) });
    if (p.squish.length) squishy.push(ref);
    prizes.clearAll();
  }
}
console.log('squishy prizes:', squishy.join(', ') || '(none)');

for (const ref of squishy) {
  const { physics, prizes, claw, director } = await env('tags');
  const p = prizes.spawn(ref, { position: { x: 0, y: 0.1, z: 0 }, rotation: quatFromEuler(0, 0.4, 0) });
  if (p.squish.some((s) => s.active)) fail(`${ref} should start rigid`);
  claw.state = 'settling'; // claw just above: soft from here on
  const t0 = performance.now();
  physics.simulate(3);
  const ms = (performance.now() - t0) / 360;
  const vols = p.squish.map((s) => s.soft.volume() / s.soft.restVolume());
  const asleep = p.squish.every((s) => s.soft.isSleeping());
  console.log(`${ref.padEnd(16)} volume ${vols.map((v) => v.toFixed(2)).join('/')} asleep=${asleep} ${ms.toFixed(2)} ms/step while settling`);
  if (!finite(p)) fail(`${ref} blew up while settling`);
  if (vols.some((v) => v < 0.85 || v > 1.15)) fail(`${ref} lost its volume`);
  if (!asleep) fail(`${ref} never fell asleep`);

  p.teleport(0.05, 0.3, -0.05);
  physics.simulate(2);
  const y = p.position().y;
  if (!finite(p) || !(y > 0 && y < 0.15)) fail(`${ref} broke after a teleport (y=${y})`);

  // The director: soft while the claw works above it, rigid again once the
  // claw has gone and it is still, without a jump at either switch (only the
  // stuffing's few-mm sag comes back) and without the prize moving afterwards.
  const jump = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
  const snap = () => p.squish.map((s) => Array.from(s.positions()));
  const pos = () => { const q = p.position(); return [q.x, q.y, q.z]; };
  const c = p.position();
  claw.head = { x: c.x, y: 0.15, z: c.z }; // toes at the part's top
  claw.state = 'dropping';
  physics.simulate(0.2);
  if (director.activeCount() !== p.squish.length) fail(`${ref} did not turn soft under the claw`);
  physics.simulate(1);
  claw.state = 'ready';
  let before = snap();
  const at0 = pos();
  let t = 0, toRigid = null;
  while (t < 3 && toRigid === null) {
    physics.simulate(1 / 60); t += 1 / 60;
    if (!director.activeCount()) toRigid = Math.max(...snap().map((v, i) => jump(v, before[i])));
  }
  physics.simulate(1);
  const moved = jump(pos(), at0);
  before = snap();
  p.squish.forEach((s) => s.activate());
  const toSoft = Math.max(...snap().map((v, i) => jump(v, before[i])));
  console.log(`${''.padEnd(16)} rigid again after ${t.toFixed(2)} s: switch ${toRigid === null ? '-' : (toRigid * 1000).toFixed(1)} mm, then moves ${(moved * 1000).toFixed(1)} mm; back to soft ${(toSoft * 1000).toFixed(1)} mm`);
  if (toRigid === null) fail(`${ref} stayed soft after the claw left`);
  if (toRigid > 0.006 || toSoft > 0.006 || moved > 0.003) fail(`${ref} jumped when switching`);
  physics.simulate(1);
  if (!finite(p)) fail(`${ref} broke when switching`);
}

for (const seed of [1, 2, 3, 4, 5, 6]) {
  const { physics, stage, prizes } = await env('pile');
  prizes.populate(stage, { seed });
  for (const p of prizes.prizes) p.squish.forEach((s) => s.activate()); // worst case: all soft
  physics.simulate(3);
  const bad = prizes.prizes.filter((p) => !finite(p)).map((p) => p.label);
  console.log(`pile seed ${seed}: ${prizes.prizes.filter((p) => p.squish.length).length} squishy, ${bad.length ? 'BLEW UP ' + bad.join(',') : 'ok'}`);
  if (bad.length) fail(`pile seed ${seed}`);
}

console.log(failed ? `RESULT: ${failed} FAILED` : 'RESULT: OK');
process.exit(failed ? 1 : 0);
