import { Events } from '../core/EventBus.js';
import { QUALITY_LEVELS } from './SceneRenderer.js';

const ORDER = ['high', 'medium', 'low'];
/** Frame time (s) above which "auto" lowers the quality (≈ under 24 fps). */
const SLOW_FRAME = 0.042;
/** Seconds to watch after a start or change before judging. */
const WARMUP = 3;

/**
 * Graphics quality: a fixed level chosen by the player, or "auto", which
 * steps the quality down while the frame rate is too low (a slow frame rate
 * makes the whole game run in slow motion). It never steps up by itself, so
 * the picture does not flicker between levels; choosing a level resets it.
 */
export class QualityGovernor {
  constructor({ renderer, session, bus }) {
    this.renderer = renderer;
    this.session = session;
    this.bus = bus;
    this.apply(session.settings.graphicsQuality);
    bus.on(Events.SETTINGS_CHANGED, ({ key, value }) => { if (key === 'graphicsQuality') this.apply(value); });
  }

  apply(setting) {
    this.auto = setting === 'auto' || !QUALITY_LEVELS[setting];
    this.level = this.auto ? 'high' : setting;
    this.renderer.setQuality(this.level);
    this.reset();
  }

  reset() {
    this.watch = 0;
    this.avg = 1 / 60;
  }

  /** Call once per rendered frame with the real frame time. */
  update(frameDt) {
    if (!this.auto || document.hidden) return;
    this.watch += frameDt;
    this.avg += (Math.min(frameDt, 0.25) - this.avg) * 0.05;
    if (this.watch < WARMUP || this.avg < SLOW_FRAME) return;
    const next = ORDER[ORDER.indexOf(this.level) + 1];
    if (!next) return;
    this.level = next;
    this.renderer.setQuality(next);
    this.reset();
    this.bus.emit(Events.TOAST, {
      message: `動作が重いため画質を「${QUALITY_LEVELS[next].label}」に下げました（カメラ・表示で変更できます）`,
      iconName: 'gauge-high',
    });
  }
}
