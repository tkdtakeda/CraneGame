/**
 * Reach test: for every stage and claw type,
 *  1) after the set-up tidy on stage load, no prize is out of the claw's reach, and
 *  2) after prizes get pushed to the walls / onto a guard, calling the staff
 *     brings every one of them back within reach without winning anything.
 * Usage: node tools/reach-test.mjs
 */
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CabinetPhysics } from '../src/machine/CabinetPhysics.js';
import { ClawController } from '../src/claw/ClawController.js';
import { SquishDirector } from '../src/game/SquishDirector.js';
import { PrizeManager } from '../src/prizes/PrizeManager.js';
import { EventBus, Events } from '../src/core/EventBus.js';
import { STAGE_PRESETS } from '../src/stages/stagePresets.js';
import { DEFAULT_SETTINGS, DIFFICULTY_PRESETS } from '../src/config/difficulty.js';
import { StaffService } from '../src/game/StaffService.js';

let fail = false;
for (const stageId of Object.keys(STAGE_PRESETS)) {
  for (const clawType of ['tri', 'duo']) {
    const physics = await PhysicsWorld.create();
    const bus = new EventBus();
    const stage = STAGE_PRESETS[stageId];
    new CabinetPhysics(physics, stage.layout);
    const prizes = new PrizeManager({ physics, bus });
    prizes.setLayout(stage.layout);
    prizes.populate(stage, { seed: 11 });
    await prizes.settle(3);
    const claw = new ClawController({ physics, bus, settings: { ...DEFAULT_SETTINGS, ...DIFFICULTY_PRESETS.easy, clawType, timeLimit: 0 }, home: stage.layout.home });
    new SquishDirector({ physics, prizes, claw });
    const staff = new StaffService({ physics, prizes, claw, bus });
    staff.setLayout(stage.layout);
    let wins = 0;
    bus.on(Events.PRIZE_WON, () => wins++);

    staff.tidy(); // done on every stage load (machine set-up)
    for (let i = 0; i < 480; i++) physics.stepOnce();
    const initial = staff.findStuck().map((p) => p.label);
    // Push prizes to the walls (and one onto a guard) like a long session would.
    const spots = [[0.37, -0.1], [-0.37, -0.25], [0.1, -0.27], [0.36, 0.27], [-0.2, -0.28]];
    const victims = prizes.prizes.slice(0, spots.length);
    victims.forEach((p, i) => p.teleport(spots[i][0], 0.12, spots[i][1]));
    const g = (stage.layout.guards || [])[0];
    if (g && prizes.prizes[spots.length]) prizes.prizes[spots.length].teleport((g.x0 + g.x1) / 2, g.h + 0.06, (g.z0 + g.z1) / 2);
    for (let i = 0; i < 360; i++) physics.stepOnce();
    const before = staff.findStuck().length;
    wins = 0; // (a pushed prize may land over a chute; only count what happens after the call)
    staff.call();
    for (let i = 0; i < 600; i++) physics.stepOnce();
    const after = staff.findStuck().map((p) => p.label);
    const ok = initial.length === 0 && after.length === 0 && wins === 0;
    if (!ok) fail = true;
    console.log(`${stageId.padEnd(7)} ${clawType}: initial out-of-reach=${initial.length}${initial.length ? ` (${initial.join(', ')})` : ''} pushed=${before} after staff=${after.length}${after.length ? ` (${after.join(', ')})` : ''} wins=${wins} ${ok ? 'ok' : 'FAIL'}`);
  }
}
console.log(fail ? 'RESULT: FAIL' : 'RESULT: OK');
