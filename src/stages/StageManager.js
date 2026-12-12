import { Events } from '../core/EventBus.js';
import { CabinetPhysics } from '../machine/CabinetPhysics.js';
import { STAGE_PRESETS } from './stagePresets.js';

/**
 * Loads sample stages (layout + prizes) and clears sample prizes.
 * Coordinates cabinet physics, prize manager, claw and renderer through
 * narrow interfaces passed in at construction.
 */
export class StageManager {
  constructor({ physics, bus, prizes, claw, renderer }) {
    this.physics = physics;
    this.bus = bus;
    this.prizes = prizes;
    this.claw = claw;
    this.renderer = renderer;
    this.cabinet = null;
    this.current = null;
    this.loading = false;
  }

  list() {
    return Object.values(STAGE_PRESETS);
  }

  /**
   * Load a stage. `shuffle` uses a fresh random seed for the pile.
   * Only allowed while the claw is idle.
   */
  async load(id, { shuffle = false, onProgress } = {}) {
    const stage = STAGE_PRESETS[id];
    if (!stage || this.loading) return false;
    if (!this.claw.isIdle) return false;
    this.loading = true;
    this.bus.emit(Events.STAGE_LOADING, { stage });
    try {
      this.prizes.clearAll();
      this.cabinet?.destroy();
      this.cabinet = new CabinetPhysics(this.physics, stage.layout);
      this.prizes.setLayout(stage.layout);
      this.claw.setHome(stage.layout.home);
      this.claw.resetToHome();
      this.renderer.setLayout(stage.layout);
      this.renderer.bindClaw(this.claw.rig);
      this.prizes.populate(stage, { seed: shuffle ? Date.now() : stage.seed, source: 'sample' });
      await this.prizes.settle(2.5, onProgress);
      this.current = stage;
      this.bus.emit(Events.STAGE_LOADED, { stage });
      return true;
    } finally {
      this.loading = false;
    }
  }

  /** Removes only sample prizes; the cabinet layout stays. */
  clearSamples() {
    return this.prizes.clearSamples();
  }
}
