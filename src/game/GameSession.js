import { Events } from '../core/EventBus.js';
import { DEFAULT_SETTINGS, DIFFICULTY_PRESETS } from '../config/difficulty.js';

/**
 * Persistent player-facing state: settings, play statistics and the
 * collection of won prizes. Emits events so the UI can react.
 */
export class GameSession {
  constructor({ bus, storage }) {
    this.bus = bus;
    this.storage = storage;
    this.settings = { ...DEFAULT_SETTINGS, ...storage.get('settings', {}) };
    this.stats = { plays: 0, wins: 0, spent: 0, ...storage.get('stats', {}) };
    /** @type {{ref:string,label:string,at:number,stage:string}[]} */
    this.collection = storage.get('collection', []);

    bus.on(Events.PLAY_STARTED, () => this.recordPlay());
    bus.on(Events.PRIZE_WON, ({ prize }) => this.recordWin(prize));
  }

  updateSetting(key, value) {
    if (this.settings[key] === value) return;
    this.settings[key] = value;
    this.storage.set('settings', this.settings);
    this.bus.emit(Events.SETTINGS_CHANGED, { key, value, settings: this.settings });
  }

  /** Apply a difficulty preset: sets the dependent values together. */
  applyDifficulty(id) {
    const p = DIFFICULTY_PRESETS[id];
    if (!p) return;
    for (const k of ['gripTorque', 'postLiftRatio', 'ropeLength', 'timeLimit']) this.updateSetting(k, p[k]);
    this.updateSetting('difficulty', id);
  }

  /** Mark difficulty as custom when a single value is tweaked. */
  markCustom() {
    this.updateSetting('difficulty', 'custom');
  }

  recordPlay() {
    this.stats.plays += 1;
    this.stats.spent += this.settings.pricePerPlay;
    this.saveStats();
  }

  recordWin(prize) {
    this.stats.wins += 1;
    this.collection.unshift({ ref: prize.variant.ref, label: prize.label, at: Date.now(), stage: this.settings.stage });
    this.storage.set('collection', this.collection);
    this.saveStats();
    this.bus.emit(Events.COLLECTION_CHANGED, { collection: this.collection });
  }

  saveStats() {
    this.storage.set('stats', this.stats);
    this.bus.emit(Events.STATS_CHANGED, { stats: this.stats });
  }

  resetStats() {
    this.stats = { plays: 0, wins: 0, spent: 0 };
    this.saveStats();
  }

  clearCollection() {
    this.collection = [];
    this.storage.set('collection', this.collection);
    this.bus.emit(Events.COLLECTION_CHANGED, { collection: this.collection });
  }
}
