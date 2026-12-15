import { EventBus, Events } from './core/EventBus.js';
import { PhysicsWorld } from './physics/PhysicsWorld.js';
import { ClawController, ClawState } from './claw/ClawController.js';
import { PrizeManager } from './prizes/PrizeManager.js';
import { StageManager } from './stages/StageManager.js';
import { STAGE_PRESETS, DEFAULT_STAGE } from './stages/stagePresets.js';
import { SceneRenderer, CAMERA_VIEWS } from './render/SceneRenderer.js';
import { QualityGovernor } from './render/QualityGovernor.js';
import { InputManager } from './input/InputManager.js';
import { SoundFX } from './audio/SoundFX.js';
import { Storage } from './storage/Storage.js';
import { GameSession } from './game/GameSession.js';
import { StaffService } from './game/StaffService.js';
import { SquishDirector } from './game/SquishDirector.js';
import { setupIcons } from './ui/icons.js';
import { Toast } from './ui/Toast.js';
import { Hud } from './ui/Hud.js';
import { ControlPad } from './ui/ControlPad.js';
import { StaffButton } from './ui/StaffButton.js';
import { Drawer } from './ui/Drawer.js';
import { StagePanel, SettingsPanel, CameraPanel, CollectionPanel, HelpPanel } from './ui/panels.js';

/**
 * Composition root: creates every service, wires them together and runs
 * the frame loop. Contains no game rules itself.
 */
async function boot() {
  setupIcons();
  const $ = (sel) => document.querySelector(sel);
  const loading = $('#loading');
  const loadingBar = $('#loading .bar > span');
  const setProgress = (p) => { loadingBar.style.width = `${Math.round(p * 100)}%`; };

  const bus = new EventBus();
  const session = new GameSession({ bus, storage: new Storage('craneGame.v1') });
  const settings = session.settings;
  if (!STAGE_PRESETS[settings.stage]) settings.stage = DEFAULT_STAGE;

  const physics = await PhysicsWorld.create();
  const renderer = new SceneRenderer($('#viewport'), physics);
  const quality = new QualityGovernor({ renderer, session, bus });
  const prizes = new PrizeManager({ physics, bus });
  const claw = new ClawController({
    physics, bus, settings, home: STAGE_PRESETS[settings.stage].layout.home,
  });
  claw.onRigChanged = (rig) => renderer.bindClaw(rig);
  renderer.bindClaw(claw.rig);
  prizes.onAdded.add((p) => renderer.addPrize(p));
  prizes.onRemoved.add((p) => renderer.removePrize(p));
  const stages = new StageManager({ physics, bus, prizes, claw, renderer });
  const squish = new SquishDirector({ physics, prizes, claw }); // stuffing turns soft only under the claw
  const staff = new StaffService({ physics, prizes, claw, bus });
  bus.on(Events.STAGE_LOADED, ({ stage }) => {
    staff.setLayout(stage.layout);
    staff.tidy(); // like staff setting up the machine before opening
  });

  const input = new InputManager();
  const sound = new SoundFX();
  sound.setEnabled(settings.sound);

  // ---- UI ----------------------------------------------------------
  new Toast($('#toasts'), bus);
  new Hud($('#hud'), bus, session);
  new ControlPad($('#controls'), { bus, input });
  new StaffButton($('#controls'), { bus, staff });
  const drawer = new Drawer($('#toolbar'), $('#drawer'));

  const pipFrame = $('#pip-frame');
  const placePip = (r) => {
    Object.assign(pipFrame.style, { left: `${r.x}px`, bottom: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    // Keep the viewpoint chip just above the PiP (or at the bottom when PiP is off).
    $('#app').style.setProperty('--pip-h', renderer.pipEnabled ? `${r.h}px` : '-10px');
  };
  renderer.onResize = placePip;
  placePip(renderer.pipRect);

  const viewChip = $('#view-chip .view-name');
  renderer.onViewChanged = (label, preset) => {
    viewChip.textContent = label;
    bus.emit(Events.CAMERA_CHANGED, { view: preset, label });
  };
  renderer.onPipLabel = (label) => { pipFrame.querySelector('.pip-label').textContent = label; };
  const setView = (view) => {
    if (!CAMERA_VIEWS[view]) return;
    renderer.setView(view);
    session.updateSetting('cameraView', view);
  };

  const loadStage = async (id, opts = {}) => {
    if (!claw.isIdle) {
      bus.emit(Events.TOAST, { message: 'プレイ中は台を切り替えできません', iconName: 'hand', type: 'warn' });
      return;
    }
    loading.hidden = false;
    setProgress(0);
    session.updateSetting('stage', id);
    const ok = await stages.load(id, { ...opts, onProgress: setProgress });
    loading.hidden = true;
    if (ok) {
      bus.emit(Events.TOAST, { message: `「${STAGE_PRESETS[id].label}」を読み込みました`, iconName: 'layer-group', type: 'success' });
    }
  };

  const panels = {
    stage: new StagePanel({ bus, stages, session, prizes, claw, loadStage }),
    settings: new SettingsPanel({ bus, session }),
    camera: new CameraPanel({ bus, session, setView }),
    collection: new CollectionPanel({ bus, session }),
    help: new HelpPanel(),
  };
  for (const p of Object.values(panels)) drawer.register(p);
  drawer.setBadge('collection', session.collection.length);
  drawer.addSeparator();
  const soundBtn = drawer.addAction({
    iconName: settings.sound ? 'volume-high' : 'volume-xmark',
    title: 'サウンド オン/オフ (M)',
    onClick: () => session.updateSetting('sound', !session.settings.sound),
  });

  // ---- settings reactions ----------------------------------------
  let rigRebuildPending = false;
  bus.on(Events.SETTINGS_CHANGED, ({ key, value }) => {
    if (key === 'clawType' || key === 'ropeLength') {
      if (claw.isIdle) claw.rebuildRig();
      else {
        rigRebuildPending = true;
        bus.emit(Events.TOAST, { message: '次のプレイから反映されます', iconName: 'clock' });
      }
    }
    if (key === 'sound') {
      sound.setEnabled(value);
      soundBtn.innerHTML = `<i class="fa-solid fa-${value ? 'volume-high' : 'volume-xmark'}" aria-hidden="true"></i>`;
      soundBtn.classList.toggle('is-off', !value);
    }
    if (key === 'sideView') {
      renderer.pipEnabled = value;
      pipFrame.hidden = !value;
      placePip(renderer.pipRect);
    }
  });
  renderer.pipEnabled = settings.sideView;
  pipFrame.hidden = !settings.sideView;
  placePip(renderer.pipRect);
  soundBtn.classList.toggle('is-off', !settings.sound);

  // ---- game flow reactions ---------------------------------------
  bus.on(Events.CLAW_STATE, ({ state }) => {
    switch (state) {
      case ClawState.MOVING: sound.start(); break;
      case ClawState.DROPPING: sound.drop(); sound.motorOn(0.8); break;
      case ClawState.SETTLING: sound.motorOff(); break;
      case ClawState.CLOSING: sound.clunk(); break;
      case ClawState.LIFTING: sound.motorOn(1.1); break;
      case ClawState.RETURNING: sound.motorOn(1.0); break;
      case ClawState.RELEASING: sound.motorOff(); sound.clunk(); break;
      case ClawState.READY:
        sound.motorOff();
        if (rigRebuildPending) { rigRebuildPending = false; claw.rebuildRig(); }
        break;
      default: break;
    }
  });
  bus.on(Events.PRIZE_WON, ({ prize }) => {
    sound.win();
    bus.emit(Events.TOAST, { message: `獲得！ ${prize.label}（${Math.round(prize.mass * 1000)}g）`, iconName: 'trophy', type: 'win', duration: 3500 });
    celebrate();
  });
  bus.on(Events.COLLECTION_CHANGED, ({ collection }) => drawer.setBadge('collection', collection.length));
  let lastSecond = -1;
  bus.on(Events.CLAW_TIMER, ({ remaining }) => {
    const sec = Math.ceil(remaining);
    if (sec !== lastSecond && sec <= 5 && sec > 0) sound.tick();
    lastSecond = sec;
  });

  const celebrate = () => {
    const el = $('#celebrate');
    el.classList.remove('is-on');
    void el.offsetWidth;
    el.classList.add('is-on');
  };

  // ---- input -------------------------------------------------------
  input.onDrop(() => claw.requestDrop());
  input.hotkey('Digit1', () => setView('front'));
  input.hotkey('Digit2', () => setView('right'));
  input.hotkey('Digit3', () => setView('left'));
  input.hotkey('Digit4', () => setView('top'));
  input.hotkey('KeyM', () => session.updateSetting('sound', !session.settings.sound));
  input.hotkey('KeyB', () => staff.call());
  for (const p of Object.values(panels)) {
    if (p.shortcut) input.hotkey(`Key${p.shortcut}`, () => drawer.toggle(p.id));
  }

  // ---- start -------------------------------------------------------
  renderer.setView(settings.cameraView in CAMERA_VIEWS ? settings.cameraView : 'front', true);
  await loadStage(settings.stage);

  let last = performance.now();
  const frame = (now) => {
    const realDt = (now - last) / 1000;
    const dt = Math.min(0.1, realDt);
    last = now;
    quality.update(realDt);
    const orbitDir = input.readOrbit();
    if (orbitDir) renderer.orbitBy(orbitDir * 1.6 * dt); // ~90° per second
    const stick = input.readStick();
    const axes = renderer.controlAxes();
    // Screen-relative → world: right * x + up * y
    claw.setStick(axes.right[0] * stick.x + axes.up[0] * stick.y, axes.right[1] * stick.x + axes.up[1] * stick.y);
    if (claw.state === ClawState.MOVING) {
      if (Math.hypot(claw.vel.x, claw.vel.z) > 0.02) sound.motorOn(1.2); else sound.motorOff();
    }
    physics.update(dt);
    renderer.sync();
    renderer.updateGuide(session.settings.dropGuide && claw.isPlayerControllable);
    renderer.render(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);

  // Expose for debugging in the browser console.
  window.craneGame = { staff, squish, physics, claw, prizes, stages, session, renderer, input };
}

boot().catch((err) => {
  console.error(err);
  const el = document.querySelector('#loading .loading-text');
  if (el) el.textContent = `起動に失敗しました: ${err.message}`;
});
