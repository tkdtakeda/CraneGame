import { Events } from '../core/EventBus.js';
import { ClawState } from '../claw/ClawController.js';
import { icon } from './icons.js';

const DIRS = [
  { key: 'up', dir: [0, 1], icon: 'arrow-up', label: '奥へ', area: 'u' },
  { key: 'left', dir: [-1, 0], icon: 'arrow-left', label: '左へ', area: 'l' },
  { key: 'right', dir: [1, 0], icon: 'arrow-right', label: '右へ', area: 'r' },
  { key: 'down', dir: [0, -1], icon: 'arrow-down', label: '手前へ', area: 'd' },
];

const RING_LEN = 2 * Math.PI * 46;

/**
 * On-screen controls (bottom-right): direction pad + large drop button.
 * The drop button carries the move-time ring (proximity: time pressure is
 * shown where the action is taken). Works with mouse and touch.
 */
export class ControlPad {
  constructor(root, { bus, input }) {
    this.root = root;
    root.innerHTML = `
      <div class="dpad" role="group" aria-label="移動">
        ${DIRS.map((d) => `<button class="dpad-btn" data-area="${d.area}" data-key="${d.key}" title="${d.label}" aria-label="${d.label}">${icon(d.icon)}</button>`).join('')}
        <span class="dpad-center" aria-hidden="true">${icon('crosshairs')}</span>
      </div>
      <button class="drop-btn" title="アームを下ろす（Space / Enter）" aria-label="アームを下ろす">
        <svg class="drop-ring" viewBox="0 0 100 100" aria-hidden="true">
          <circle class="ring-bg" cx="50" cy="50" r="46"/>
          <circle class="ring-fg" cx="50" cy="50" r="46" stroke-dasharray="${RING_LEN}" stroke-dashoffset="0"/>
        </svg>
        <span class="drop-label">${icon('angles-down')}<b>下ろす</b><small class="drop-time"></small></span>
      </button>`;

    this.dropBtn = root.querySelector('.drop-btn');
    this.ringFg = root.querySelector('.ring-fg');
    this.timeEl = root.querySelector('.drop-time');

    for (const btn of root.querySelectorAll('.dpad-btn')) {
      const d = DIRS.find((x) => x.key === btn.dataset.key);
      btn.addEventListener('pointerdown', (e) => {
        btn.setPointerCapture(e.pointerId);
        input.pressVirtual(e.pointerId, d.dir);
        btn.classList.add('is-pressed');
      });
      const release = (e) => {
        input.releaseVirtual(e.pointerId);
        btn.classList.remove('is-pressed');
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    }
    this.dropBtn.addEventListener('click', () => input.fireDrop());

    bus.on(Events.CLAW_TIMER, ({ remaining, limit }) => this.setTimer(remaining, limit));
    bus.on(Events.CLAW_STATE, ({ state }) => this.onState(state));
  }

  setTimer(remaining, limit) {
    const frac = limit > 0 ? remaining / limit : 1;
    this.ringFg.style.strokeDashoffset = String(RING_LEN * (1 - frac));
    this.timeEl.textContent = limit > 0 ? `${Math.ceil(remaining)}秒` : '';
    this.dropBtn.classList.toggle('is-urgent', limit > 0 && remaining <= 5);
  }

  onState(state) {
    const controllable = state === ClawState.READY || state === ClawState.MOVING;
    this.root.classList.toggle('is-locked', !controllable);
    this.dropBtn.disabled = !controllable;
    if (state !== ClawState.MOVING) {
      this.setTimer(1, 0);
      this.dropBtn.classList.remove('is-urgent');
    }
  }
}
