/**
 * Soft-body (squishy plush) checks, headless with the real physics:
 *  1. each squishy prize settles, keeps its volume and falls asleep;
 *  2. a teleport (staff call, escape recovery) leaves it intact;
 *  3. several random piles settle without a soft body blowing up.
 * Usage: npm run test:squish
 */
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CabinetPhysics } from '../src/machine/CabinetPhysics.js';
import { PrizeManager } from '../src/prizes/PrizeManager.js';
import { PrizeRegistry } from '../src/prizes/PrizeRegistry.js';
import { EventBus } from '../src/core/EventBus.js';
import { STAGE_PRESETS } from '../src/stages/stagePresets.js';
import { quatFromEuler } from '../src/core/MathUtil.js';

let failed = 0;
const fail = (msg) => { failed++; console.log('  FAIL', msg); };
const finite = (p) => p.squish.every((s) => s.positions().every(Number.isFinite));

async function env(stageId) {
  const physics = await PhysicsWorld.create();
  const stage = STAGE_PRESETS[stageId];
  new CabinetPhysics(physics, stage.layout);
  const prizes = new PrizeManager({ physics, bus: new EventBus() });
  prizes.setLayout(stage.layout);
  return { physics, stage, prizes };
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
  const { physics, prizes } = await env('tags');
  const p = prizes.spawn(ref, { position: { x: 0, y: 0.1, z: 0 }, rotation: quatFromEuler(0, 0.4, 0) });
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
}

for (const seed of [1, 2, 3, 4, 5, 6]) {
  const { physics, stage, prizes } = await env('pile');
  prizes.populate(stage, { seed });
  physics.simulate(3);
  const bad = prizes.prizes.filter((p) => !finite(p)).map((p) => p.label);
  console.log(`pile seed ${seed}: ${prizes.prizes.filter((p) => p.squish.length).length} squishy, ${bad.length ? 'BLEW UP ' + bad.join(',') : 'ok'}`);
  if (bad.length) fail(`pile seed ${seed}`);
}

console.log(failed ? `RESULT: ${failed} FAILED` : 'RESULT: OK');
process.exit(failed ? 1 : 0);
