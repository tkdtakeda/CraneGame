import { Events } from '../core/EventBus.js';
import { ClawState } from '../claw/ClawController.js';
import { icon } from './icons.js';

/**
 * "店員さんを呼ぶ" button beside the play controls. It shows how many prizes
 * are stuck out of reach (badge + gentle pulse), so the player knows help is
 * available without having to guess; it is disabled during a play.
 */
export class StaffButton {
  constructor(root, { bus, staff }) {
    this.staff = staff;
    this.btn = document.createElement('button');
    this.btn.className = 'staff-btn';
    this.btn.title = '店員さんを呼ぶ (B)：壁際や仕切りの上で取れなくなった景品を、取れる位置に置き直します';
    this.btn.setAttribute('aria-label', '店員さんを呼ぶ');
    this.btn.innerHTML = `${icon('bell-concierge')}<span class="staff-label">店員</span><span class="tool-badge" hidden></span>`;
    this.badge = this.btn.querySelector('.tool-badge');
    root.prepend(this.btn);
    this.btn.addEventListener('click', () => this.call());

    bus.on(Events.CLAW_STATE, ({ state }) => {
      const idle = state === ClawState.READY;
      this.btn.disabled = !(idle || state === ClawState.MOVING);
      // Prizes may still be sliding when the play ends: count once they rest.
      if (idle) this.refreshSoon(1500);
    });
    bus.on(Events.STAGE_LOADED, () => this.refreshSoon(500));
    bus.on(Events.STAFF_CALLED, () => this.refreshSoon(1500));
    this.refreshSoon(800);
    // Prizes can also creep after the last check: look again now and then (cheap).
    setInterval(() => { if (!this.btn.disabled && !document.hidden) this.refresh(); }, 3000);
  }

  call() {
    this.btn.classList.add('is-ringing');
    setTimeout(() => this.btn.classList.remove('is-ringing'), 700);
    this.staff.call();
  }

  refreshSoon(ms) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.refresh(), ms);
  }

  refresh() {
    const n = this.staff.findStuck().length;
    this.badge.hidden = n === 0;
    this.badge.textContent = String(n);
    this.btn.classList.toggle('has-stuck', n > 0);
  }
}
