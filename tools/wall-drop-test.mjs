/**
 * Wall drop test: dropping at the travel limits (walls, corners, chute guards)
 * must lower the claw all the way down, not stop where the open toes touch
 * the glass. Usage: node tools/wall-drop-test.mjs [stageId]
 */
import { PhysicsWorld } from '../src/physics/PhysicsWorld.js';
import { CabinetPhysics } from '../src/machine/CabinetPhysics.js';
import { ClawController, ClawState } from '../src/claw/ClawController.js';
import { EventBus } from '../src/core/EventBus.js';
import { STAGE_PRESETS } from '../src/stages/stagePresets.js';
import { DEFAULT_SETTINGS, DIFFICULTY_PRESETS } from '../src/config/difficulty.js';
import { CRANE } from '../src/config/machine.js';
const stageId = process.argv[2] || 'pile';
let fail = false;
for (const clawType of ['tri', 'duo']) {
  const physics = await PhysicsWorld.create();
  const stage = STAGE_PRESETS[stageId];
  new CabinetPhysics(physics, stage.layout);
  const claw = new ClawController({ physics, bus: new EventBus(), settings: { ...DEFAULT_SETTINGS, ...DIFFICULTY_PRESETS.easy, clawType, timeLimit: 0 }, home: stage.layout.home });
  const b = claw.bounds();
  const pts = [[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [(b.x0 + b.x1) / 2, b.z0], [b.x1, 0], [(b.x0 + b.x1) / 2, b.z1],
    ...(stage.layout.guards || []).map((g) => [(g.x0 + g.x1) / 2, (g.z0 + g.z1) / 2])];
  for (const [x, z] of pts) {
    let t = 0;
    while (t < 10) { const dx = x - claw.pos.x, dz = z - claw.pos.z, d = Math.hypot(dx, dz); if (d < 0.003) break; const k = Math.min(1, d / 0.03); claw.setStick(dx / d * k, dz / d * k); physics.stepOnce(); t += 1 / 120; }
    claw.setStick(0, 0); for (let i = 0; i < 180; i++) physics.stepOnce();
    claw.requestDrop(); physics.stepOnce();
    const w0 = claw.winchY; let why = '';
    while (claw.state === ClawState.DROPPING) {
      const vy = claw.rig.head.linvel().y, s = claw.rig.ropeSlack();
      physics.stepOnce();
      if (claw.state !== ClawState.DROPPING) why = s > CRANE.slackTolerance ? `slack` : (claw.winchY <= claw.minWinchY() + 1e-6 ? 'bottom' : `vel ${vy.toFixed(3)}`);
    }
    const h = claw.rig.head.translation();
    const lowered = w0 - claw.winchY;
    if (lowered < 0.3) fail = true; // stopped high above the floor = false landing
    console.log(`${clawType} at (${x.toFixed(2)},${z.toFixed(2)}): lowered ${((w0 - claw.winchY) * 100).toFixed(1)}cm, head y=${h.y.toFixed(3)} stop=${why}`);
    while (claw.state !== ClawState.READY) physics.stepOnce();
  }
}
console.log(fail ? 'RESULT: FAIL' : 'RESULT: OK');
