/**
 * Unifies keyboard, on-screen buttons and gamepads into abstract actions:
 *   - stick: screen-space direction {x: right+, y: up(away)+}
 *   - drop:  edge-triggered
 *   - hotkeys: named shortcuts
 * Consumers never touch DOM events directly.
 */
const KEY_DIRS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, 1], KeyW: [0, 1],
  ArrowDown: [0, -1], KeyS: [0, -1],
};
const DROP_KEYS = new Set(['Space', 'Enter', 'NumpadEnter']);
/** Walk around the cabinet: Q = to the left side, E = to the right side. */
const ORBIT_KEYS = { KeyQ: -1, KeyE: 1 };

export class InputManager {
  constructor() {
    this.keys = new Set();
    this.virtual = new Map(); // pointerId → [dx, dy] from on-screen pad
    this.dropHandlers = new Set();
    this.hotkeys = new Map();
    this.gamepadDropWasDown = false;

    window.addEventListener('keydown', (e) => this.onKeyDown(e));
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => { this.keys.clear(); this.virtual.clear(); });
  }

  onDrop(fn) { this.dropHandlers.add(fn); }

  /** Register a hotkey (KeyboardEvent.code) → handler. */
  hotkey(code, fn) { this.hotkeys.set(code, fn); }

  isTyping(e) {
    const t = e.target;
    return t && (t.tagName === 'INPUT' && t.type !== 'range' && t.type !== 'checkbox' || t.tagName === 'TEXTAREA' || t.isContentEditable);
  }

  onKeyDown(e) {
    if (this.isTyping(e)) return;
    if (KEY_DIRS[e.code]) {
      // Arrow keys on a focused slider adjust the slider instead.
      if (e.target?.type === 'range') return;
      this.keys.add(e.code);
      e.preventDefault();
      return;
    }
    if (ORBIT_KEYS[e.code] && !e.ctrlKey && !e.metaKey) {
      this.keys.add(e.code);
      e.preventDefault();
      return;
    }
    if (DROP_KEYS.has(e.code)) {
      // Let Enter/Space activate focused buttons in the side panel.
      const tag = e.target?.tagName;
      if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'INPUT') return;
      if (!e.repeat) this.fireDrop();
      e.preventDefault();
      return;
    }
    const hk = this.hotkeys.get(e.code);
    if (hk && !e.ctrlKey && !e.metaKey && !e.altKey) {
      hk(e);
      e.preventDefault();
    }
  }

  fireDrop() {
    for (const fn of this.dropHandlers) fn();
  }

  /** On-screen pad: press/release a direction for a pointer. */
  pressVirtual(pointerId, dir) { this.virtual.set(pointerId, dir); }
  releaseVirtual(pointerId) { this.virtual.delete(pointerId); }

  /** Current stick in screen space; call once per frame. */
  readStick() {
    let x = 0, y = 0;
    for (const code of this.keys) {
      if (!KEY_DIRS[code]) continue;
      x += KEY_DIRS[code][0]; y += KEY_DIRS[code][1];
    }
    for (const [dx, dy] of this.virtual.values()) { x += dx; y += dy; }
    const pad = this.pollGamepad();
    x += pad.x; y += pad.y;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  /** Orbit direction from held keys / gamepad shoulder buttons: -1, 0 or 1. */
  readOrbit() {
    let o = 0;
    for (const code of this.keys) o += ORBIT_KEYS[code] || 0;
    const gp = navigator.getGamepads ? [...navigator.getGamepads()].find(Boolean) : null;
    if (gp) o += (gp.buttons[5]?.pressed ? 1 : 0) - (gp.buttons[4]?.pressed ? 1 : 0);
    return Math.sign(o);
  }

  pollGamepad() {
    const pads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (const gp of pads) {
      if (!gp) continue;
      let x = gp.axes[0] || 0, y = -(gp.axes[1] || 0);
      if (Math.hypot(x, y) < 0.2) { x = 0; y = 0; }
      const b = gp.buttons;
      if (b[14]?.pressed) x = -1;
      if (b[15]?.pressed) x = 1;
      if (b[12]?.pressed) y = 1;
      if (b[13]?.pressed) y = -1;
      const dropDown = !!b[0]?.pressed;
      if (dropDown && !this.gamepadDropWasDown) this.fireDrop();
      this.gamepadDropWasDown = dropDown;
      return { x, y };
    }
    return { x: 0, y: 0 };
  }
}
