import { Events } from '../core/EventBus.js';
import { ClawState } from '../claw/ClawController.js';
import { icon } from './icons.js';

/** Phases shown in the stepper (chunked to 5 steps to keep it scannable). */
const PHASES = [
  { id: 'move', label: '移動', icon: 'arrows-up-down-left-right' },
  { id: 'down', label: '下降', icon: 'angles-down' },
  { id: 'grab', label: 'つかむ', icon: 'hand-back-fist' },
  { id: 'up', label: '上昇', icon: 'arrow-up' },
  { id: 'back', label: '返却', icon: 'box-open' },
];

const STATE_TO_PHASE = {
  [ClawState.READY]: 'move', [ClawState.MOVING]: 'move',
  [ClawState.DROPPING]: 'down', [ClawState.SETTLING]: 'down',
  [ClawState.CLOSING]: 'grab',
  [ClawState.LIFTING]: 'up', [ClawState.HOLDING]: 'up',
  [ClawState.RETURNING]: 'back', [ClawState.RELEASING]: 'back', [ClawState.RESETTING]: 'back',
};

const HINTS = {
  [ClawState.READY]: '矢印キー / WASD でアームを動かし、Space で下ろします',
  [ClawState.MOVING]: '狙いを定めて Space（下ろす）。Q / E で横に回り込むと奥行きが見えます',
  [ClawState.DROPPING]: 'アームが下降中…',
  [ClawState.SETTLING]: '着地しました',
  [ClawState.CLOSING]: 'つかんでいます',
  [ClawState.LIFTING]: '持ち上げ中…',
  [ClawState.HOLDING]: '持ち上げ中…',
  [ClawState.RETURNING]: '落とし口へ移動中',
  [ClawState.RELEASING]: 'アームを開きます',
  [ClawState.RESETTING]: '次のプレイの準備中',
};

/**
 * Heads-up display: play stats (top-left), phase stepper + hint (top-centre).
 */
export class Hud {
  constructor(root, bus, session) {
    this.root = root;
    this.session = session;
    root.innerHTML = `
      <div class="hud-stats" aria-label="プレイ情報">
        <div class="chip" title="プレイ回数">${icon('gamepad')}<span data-stat="plays">0</span><small>回</small></div>
        <div class="chip chip--accent" title="獲得数">${icon('trophy')}<span data-stat="wins">0</span><small>個</small></div>
        <div class="chip" title="使用額（1プレイの金額は設定で変更）">${icon('coins')}<small>¥</small><span data-stat="spent">0</span></div>
        <div class="chip" title="台に残っている景品の数">${icon('gift')}<span data-stat="left">0</span><small>残り</small></div>
      </div>
      <div class="hud-phase">
        <ol class="stepper" aria-label="プレイの進行">
          ${PHASES.map((p) => `<li data-phase="${p.id}">${icon(p.icon)}<span>${p.label}</span></li>`).join('')}
        </ol>
        <p class="hint" aria-live="polite"></p>
      </div>`;
    this.statEls = Object.fromEntries([...root.querySelectorAll('[data-stat]')].map((el) => [el.dataset.stat, el]));
    this.phaseEls = [...root.querySelectorAll('[data-phase]')];
    this.hintEl = root.querySelector('.hint');

    bus.on(Events.STATS_CHANGED, ({ stats }) => this.renderStats(stats, true));
    bus.on(Events.CLAW_STATE, ({ state }) => this.renderPhase(state));
    bus.on(Events.PRIZES_CHANGED, ({ count }) => this.setStat('left', count));
    this.renderStats(session.stats, false);
    this.renderPhase(ClawState.READY);
  }

  setStat(key, value, flash = true) {
    const el = this.statEls[key];
    if (!el) return;
    const text = key === 'spent' ? value.toLocaleString('ja-JP') : String(value);
    if (el.textContent === text) return;
    el.textContent = text;
    if (flash) {
      const chip = el.closest('.chip');
      chip.classList.remove('bump');
      void chip.offsetWidth; // restart animation
      chip.classList.add('bump');
    }
  }

  renderStats(stats, flash) {
    this.setStat('plays', stats.plays, flash);
    this.setStat('wins', stats.wins, flash);
    this.setStat('spent', stats.spent, flash);
  }

  renderPhase(state) {
    const phase = STATE_TO_PHASE[state];
    const idx = PHASES.findIndex((p) => p.id === phase);
    this.phaseEls.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx && state !== ClawState.READY);
      el.classList.toggle('is-done', i < idx);
    });
    this.hintEl.textContent = HINTS[state] || '';
  }
}
