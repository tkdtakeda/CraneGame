import { icon } from './icons.js';

/**
 * Side toolbar (compact icon buttons) + a single slide-out drawer.
 * Panels register themselves; the drawer shows one at a time, closed by
 * default, so the 3D view keeps maximum space. Esc or the same icon closes.
 *
 * Panel contract: { id, title, icon, mount(container), onOpen?() }
 */
export class Drawer {
  constructor(toolbarEl, drawerEl) {
    this.toolbar = toolbarEl;
    this.drawer = drawerEl;
    this.panels = new Map();
    this.openId = null;
    drawerEl.innerHTML = `
      <header class="drawer-head">
        <h2 class="drawer-title"></h2>
        <button class="icon-btn drawer-close" title="閉じる (Esc)" aria-label="閉じる">${icon('xmark')}</button>
      </header>
      <div class="drawer-body"></div>`;
    this.titleEl = drawerEl.querySelector('.drawer-title');
    this.bodyEl = drawerEl.querySelector('.drawer-body');
    drawerEl.querySelector('.drawer-close').addEventListener('click', () => this.close());
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Escape' && this.openId) { this.close(); e.preventDefault(); }
    });
  }

  /** Add a panel and its toolbar button. */
  register(panel) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn';
    btn.title = panel.title + (panel.shortcut ? ` (${panel.shortcut})` : '');
    btn.setAttribute('aria-label', panel.title);
    btn.setAttribute('aria-expanded', 'false');
    btn.innerHTML = `${icon(panel.icon)}<span class="tool-badge" hidden></span>`;
    btn.addEventListener('click', () => this.toggle(panel.id));
    this.toolbar.appendChild(btn);
    const section = document.createElement('section');
    section.className = 'panel';
    section.dataset.panel = panel.id;
    section.hidden = true;
    this.bodyEl.appendChild(section);
    panel.mount(section);
    this.panels.set(panel.id, { panel, btn, section });
    return btn;
  }

  /** Toolbar button with an immediate action (no panel), e.g. mute. */
  addAction({ iconName, title, onClick }) {
    const btn = document.createElement('button');
    btn.className = 'tool-btn tool-btn--action';
    btn.title = title;
    btn.setAttribute('aria-label', title);
    btn.innerHTML = icon(iconName);
    btn.addEventListener('click', () => onClick(btn));
    this.toolbar.appendChild(btn);
    return btn;
  }

  addSeparator() {
    const hr = document.createElement('span');
    hr.className = 'tool-sep';
    this.toolbar.appendChild(hr);
  }

  setBadge(id, value) {
    const entry = this.panels.get(id);
    if (!entry) return;
    const badge = entry.btn.querySelector('.tool-badge');
    badge.hidden = !value;
    badge.textContent = value > 99 ? '99+' : String(value);
    badge.classList.remove('bump');
    void badge.offsetWidth;
    badge.classList.add('bump');
  }

  toggle(id) {
    if (this.openId === id) this.close();
    else this.open(id);
  }

  open(id) {
    const entry = this.panels.get(id);
    if (!entry) return;
    for (const [pid, e] of this.panels) {
      const active = pid === id;
      e.section.hidden = !active;
      e.btn.classList.toggle('is-active', active);
      e.btn.setAttribute('aria-expanded', String(active));
    }
    this.titleEl.innerHTML = `${icon(entry.panel.icon)}<span>${entry.panel.title}</span>`;
    this.drawer.classList.add('is-open');
    this.openId = id;
    entry.panel.onOpen?.();
  }

  close() {
    this.drawer.classList.remove('is-open');
    for (const e of this.panels.values()) {
      e.btn.classList.remove('is-active');
      e.btn.setAttribute('aria-expanded', 'false');
    }
    this.openId = null;
    // Return focus to the game so keys control the claw again.
    if (document.activeElement && this.drawer.contains(document.activeElement)) document.activeElement.blur();
  }
}
