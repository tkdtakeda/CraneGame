import { Events } from '../core/EventBus.js';
import { icon } from './icons.js';

/** Short-lived notifications in the top centre (non-blocking). */
export class Toast {
  constructor(root, bus) {
    this.root = root;
    bus.on(Events.TOAST, (t) => this.show(t));
  }

  show({ message, type = 'info', iconName = 'circle-info', duration = 2600 }) {
    const el = document.createElement('div');
    el.className = `toast toast--${type}`;
    el.setAttribute('role', 'status');
    el.innerHTML = `${icon(iconName)}<span></span>`;
    el.querySelector('span').textContent = message;
    this.root.appendChild(el);
    requestAnimationFrame(() => el.classList.add('is-visible'));
    setTimeout(() => {
      el.classList.remove('is-visible');
      setTimeout(() => el.remove(), 400);
    }, duration);
  }
}
