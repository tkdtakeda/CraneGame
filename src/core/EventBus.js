/**
 * Minimal publish/subscribe hub.
 * Modules communicate through events so that UI, audio, game logic and
 * physics stay decoupled (Dependency Inversion: they depend on event names,
 * not on each other).
 */
export class EventBus {
  constructor() {
    /** @type {Map<string, Set<Function>>} */
    this.listeners = new Map();
  }

  /** Subscribe; returns an unsubscribe function. */
  on(type, handler) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(handler);
    return () => this.off(type, handler);
  }

  off(type, handler) {
    const set = this.listeners.get(type);
    if (set) set.delete(handler);
  }

  emit(type, payload) {
    const set = this.listeners.get(type);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        handler(payload);
      } catch (err) {
        console.error(`[EventBus] handler for "${type}" failed`, err);
      }
    }
  }
}

/** Event names used across the application (single source of truth). */
export const Events = Object.freeze({
  CLAW_STATE: 'claw:state',          // { state, prev }
  CLAW_TIMER: 'claw:timer',          // { remaining, limit }
  CLAW_CONTACT: 'claw:contact',      // claw touched down
  PLAY_STARTED: 'play:started',
  PLAY_FINISHED: 'play:finished',    // { won: Prize[] }
  PRIZE_WON: 'prize:won',            // { prize }
  PRIZES_CHANGED: 'prizes:changed',  // { count }
  STAGE_LOADING: 'stage:loading',    // { preset }
  STAGE_LOADED: 'stage:loaded',      // { preset }
  SETTINGS_CHANGED: 'settings:changed', // { key, value, settings }
  STATS_CHANGED: 'stats:changed',    // { stats }
  COLLECTION_CHANGED: 'collection:changed',
  CAMERA_CHANGED: 'camera:changed',  // { view }
  STAFF_CALLED: 'staff:called',      // { moved }
  TOAST: 'ui:toast',                 // { message, type, icon }
});
