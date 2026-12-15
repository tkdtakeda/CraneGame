/**
 * Headless physics test: runs the real claw/prize code in Node (no rendering)
 * and reports whether the claw can grab, lift and win specific prizes.
 * Usage: node tools/sim-test.mjs [scenario]
 */
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CabinetPhysics } from '../src/machine/CabinetPhysics.js';
import { ClawController, ClawState } from '../src/claw/ClawController.js';
import { SquishDirector } from '../src/game/SquishDirector.js';
import { PrizeManager } from '../src/prizes/PrizeManager.js';
import { EventBus, Events } from '../src/core/EventBus.js';
import { STAGE_PRESETS } from '../src/stages/stagePresets.js';
import { DEFAULT_SETTINGS, DIFFICULTY_PRESETS } from '../src/config/difficulty.js';
import { quatFromEuler } from '../src/core/MathUtil.js';
import { PrizeRegistry } from '../src/prizes/PrizeRegistry.js';

async function makeEnv(stageId, difficulty, clawType = 'tri') {
  const physics = await PhysicsWorld.create();
  const bus = new EventBus();
  const stage = STAGE_PRESETS[stageId];
  const cabinet = new CabinetPhysics(physics, stage.layout);
  const d = DIFFICULTY_PRESETS[difficulty];
  const settings = { ...DEFAULT_SETTINGS, ...d, clawType, timeLimit: 0 };
  const prizes = new PrizeManager({ physics, bus });
  prizes.setLayout(stage.layout);
  const claw = new ClawController({ physics, bus, settings, home: stage.layout.home });
  new SquishDirector({ physics, prizes, claw });
  return { physics, bus, stage, cabinet, settings, prizes, claw };
}

/** Steer the gantry to (x,z), drop, and run the play to completion. */
function play(env, x, z, log = false) {
  const { physics, claw, bus } = env;
  const won = [];
  let maxLift = -1;
  let tracked = null;
  const off = bus.on(Events.PRIZE_WON, ({ prize }) => won.push(prize.label));
  const offState = log ? bus.on(Events.CLAW_STATE, ({ state }) => {
    const h = claw.rig.headPosition();
    console.log(`  t=${physics.time.toFixed(2)} ${state} winch=${claw.winchY.toFixed(3)} head=(${h.x.toFixed(3)},${h.y.toFixed(3)},${h.z.toFixed(3)})`);
  }) : () => {};
  let t = 0;
  // steering phase
  while (t < 20) {
    const dx = x - claw.pos.x, dz = z - claw.pos.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.004 && Math.hypot(claw.vel.x, claw.vel.z) < 0.01) { claw.setStick(0, 0); break; }
    const k = Math.min(1, d / 0.03);
    claw.setStick((dx / (d || 1)) * k, (dz / (d || 1)) * k);
    physics.stepOnce(); t += physics.world.timestep;
  }
  // let sway settle a little like a player would
  for (let i = 0; i < 60; i++) physics.stepOnce();
  claw.requestDrop();
  physics.stepOnce();
  let guard = 0;
  while (claw.state !== ClawState.READY && guard++ < 120 * 40) {
    physics.stepOnce();
    if (claw.state === ClawState.HOLDING) {
      // the prize closest to the head counts as "lifted" if above 0.15
      const h = claw.rig.headPosition();
      for (const p of env.prizes.prizes) {
        const pp = p.position();
        if (Math.hypot(pp.x - h.x, pp.z - h.z) < 0.15 && pp.y > 0.2) { maxLift = Math.max(maxLift, pp.y); tracked = p.label; }
      }
    }
  }
  // wait for the drop to finish
  for (let i = 0; i < 240; i++) physics.stepOnce();
  off(); offState();
  return { won, lifted: tracked, maxLift };
}

async function singlePrize(ref, difficulty, clawType, { lying = false, yaw = 0, log = false } = {}) {
  const env = await makeEnv('tags', difficulty, clawType);
  env.prizes.clearAll();
  env.prizes.spawn(ref, { position: { x: 0, y: 0.08, z: 0 }, rotation: quatFromEuler(lying ? -1.4 : 0, yaw, 0) });
  await env.prizes.settle(1.5);
  const p0 = env.prizes.prizes[0].position();
  const r = play(env, p0.x, p0.z, log);
  return { ref, difficulty, clawType, lying, ...r };
}

async function main() {
  const scenario = process.argv[2] || 'single';
  if (scenario === 'single') {
    const log = process.argv.includes('--log');
    for (const clawType of ['tri', 'duo']) {
      for (const diff of ['real', 'easy', 'practice']) {
        for (const ref of ['plush:bear', 'plush:jumbo', 'ball:capsule', 'box:smallBox', 'tin:candyTin', 'box:figureBox']) {
          const r = await singlePrize(ref, diff, clawType, { log });
          console.log(`${clawType.padEnd(4)} ${diff.padEnd(9)} ${ref.padEnd(16)} lifted=${r.lifted ? 'Y' : '-'} maxY=${r.maxLift.toFixed(2)} won=${r.won.length}`);
        }
      }
    }
  } else if (scenario === 'kinds') {
    // Every catalog item: settles stably on its own, and can the claw take it?
    const clawType = process.argv[3] || 'tri';
    const diff = process.argv[4] || 'easy';
    const filter = process.argv[5]; // optional substring, e.g. "neko"
    for (const { ref } of PrizeRegistry.catalog()) {
      if (filter && !ref.includes(filter)) continue;
      const env = await makeEnv('tags', diff, clawType);
      env.prizes.clearAll();
      env.prizes.spawn(ref, { position: { x: 0, y: 0.1, z: 0 }, rotation: quatFromEuler(0, 0, 0) });
      await env.prizes.settle(2);
      const p = env.prizes.prizes[0];
      const pos = p.position();
      const speed = Math.hypot(...Object.values(p.core.linvel()));
      const ok = Number.isFinite(pos.y) && pos.y > 0 && pos.y < 0.15 && speed < 0.05;
      const r = play(env, pos.x, pos.z);
      console.log(`${ref.padEnd(20)} rest y=${pos.y.toFixed(3)} v=${speed.toFixed(3)} ${ok ? 'stable' : 'UNSTABLE'}  lifted=${r.lifted ? 'Y' : '-'} won=${r.won.length}`);
    }
  } else if (scenario === 'pile') {
    const env = await makeEnv('pile', 'easy');
    env.prizes.populate(env.stage, { seed: Number(process.argv[3]) || undefined });
    const t0 = Date.now();
    await env.prizes.settle(3);
    console.log(`settled ${env.prizes.prizes.length} prizes in ${Date.now() - t0}ms`);
    const heights = env.prizes.prizes.map((p) => p.position().y);
    console.log('max height', Math.max(...heights).toFixed(3), 'min', Math.min(...heights).toFixed(3));
    let wins = 0;
    for (let i = 0; i < 12; i++) {
      // aim at the prize nearest the chute
      const home = env.stage.layout.home;
      const cand = env.prizes.prizes.filter((p) => !p.won).map((p) => ({ p, d: Math.hypot(p.position().x - home.x, p.position().z - home.z) }))
        .sort((a, b) => a.d - b.d)[0];
      const pos = cand.p.position();
      const t1 = Date.now();
      const r = play(env, pos.x, pos.z);
      wins += r.won.length;
      console.log(`try ${i + 1}: target=${cand.p.label} lifted=${r.lifted || '-'} won=${r.won.join(',') || '-'} (${Date.now() - t1}ms)`);
    }
    console.log('total wins', wins);
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
