import { icon } from './icons.js';

/**
 * Small form building blocks shared by panels. They implement the common
 * usability rules in one place:
 *   - visible "applied" feedback when a value is taken over
 *   - focusing a text/number field selects its whole content
 *   - Enter commits and moves focus to the next field
 *   - two-step confirmation for destructive buttons (no modal needed)
 */

/** Flash a "applied" check next to an element. */
export function flashApplied(el) {
  const target = el.closest('.field') || el;
  target.classList.remove('applied');
  void target.offsetWidth;
  target.classList.add('applied');
}

/** Segmented control (radio group). options: [{value,label,icon?}] */
export function segmented({ name, label, options, value, onChange }) {
  const wrap = document.createElement('div');
  wrap.className = 'field';
  wrap.innerHTML = `
    <span class="field-label">${label}<span class="applied-mark">${icon('check')}</span></span>
    <div class="segmented" role="radiogroup" aria-label="${label}">
      ${options.map((o) => `
        <button type="button" role="radio" data-value="${o.value}" aria-checked="${o.value === value}">
          ${o.icon ? icon(o.icon) : ''}<span>${o.label}</span>
        </button>`).join('')}
    </div>`;
  const buttons = [...wrap.querySelectorAll('[role=radio]')];
  const set = (v) => buttons.forEach((b) => b.setAttribute('aria-checked', String(b.dataset.value === String(v))));
  buttons.forEach((b) => b.addEventListener('click', () => {
    set(b.dataset.value);
    onChange(b.dataset.value);
    flashApplied(wrap);
  }));
  wrap.dataset.name = name;
  return { el: wrap, set };
}

/** Range slider with live value badge. format(v) → display string. */
export function slider({ label, hint, min, max, step, value, format, onInput, iconName }) {
  const wrap = document.createElement('label');
  wrap.className = 'field';
  wrap.innerHTML = `
    <span class="field-label">${iconName ? icon(iconName) : ''}${label}
      <output class="field-value"></output><span class="applied-mark">${icon('check')}</span></span>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${value}">
    ${hint ? `<span class="field-hint">${hint}</span>` : ''}`;
  const input = wrap.querySelector('input');
  const out = wrap.querySelector('output');
  const render = (v) => { out.textContent = format(Number(v)); };
  render(value);
  input.addEventListener('input', () => render(input.value));
  input.addEventListener('change', () => { onInput(Number(input.value)); flashApplied(wrap); });
  return { el: wrap, set: (v) => { input.value = v; render(v); } };
}

/** On/off switch. */
export function toggle({ label, hint, value, onChange, iconName }) {
  const wrap = document.createElement('label');
  wrap.className = 'field field--row';
  wrap.innerHTML = `
    <span class="field-label">${iconName ? icon(iconName) : ''}${label}<span class="applied-mark">${icon('check')}</span>
      ${hint ? `<span class="field-hint">${hint}</span>` : ''}</span>
    <input type="checkbox" class="switch" ${value ? 'checked' : ''}>`;
  const input = wrap.querySelector('input');
  input.addEventListener('change', () => { onChange(input.checked); flashApplied(wrap); });
  return { el: wrap, set: (v) => { input.checked = !!v; } };
}

/** Number input: select-all on focus, Enter commits and jumps to next field. */
export function numberField({ label, value, min, max, step = 1, suffix = '', onCommit }) {
  const wrap = document.createElement('label');
  wrap.className = 'field field--row';
  wrap.innerHTML = `
    <span class="field-label">${label}<span class="applied-mark">${icon('check')}</span></span>
    <span class="number-wrap"><input type="number" inputmode="numeric" min="${min}" max="${max}" step="${step}" value="${value}"><small>${suffix}</small></span>`;
  const input = wrap.querySelector('input');
  input.addEventListener('focus', () => input.select());
  const commit = () => {
    let v = Number(input.value);
    if (!Number.isFinite(v)) v = value;
    v = Math.min(max, Math.max(min, v));
    input.value = v;
    onCommit(v);
    flashApplied(wrap);
  };
  input.addEventListener('change', commit);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      commit();
      focusNext(input);
    }
  });
  return { el: wrap, set: (v) => { input.value = v; } };
}

function focusNext(el) {
  const scope = el.closest('.panel') || document;
  const focusables = [...scope.querySelectorAll('input, button, select')].filter((x) => !x.disabled && x.offsetParent);
  const i = focusables.indexOf(el);
  focusables[(i + 1) % focusables.length]?.focus();
}

/** Button requiring a second click within 3 s (destructive actions). */
export function confirmButton({ label, iconName, confirmLabel = 'もう一度押すと実行', className = '', onConfirm }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn ${className}`;
  const idle = () => { btn.innerHTML = `${icon(iconName)}<span>${label}</span>`; btn.classList.remove('is-confirming'); };
  idle();
  let timer = null;
  btn.addEventListener('click', () => {
    if (btn.classList.contains('is-confirming')) {
      clearTimeout(timer);
      idle();
      onConfirm();
      return;
    }
    btn.classList.add('is-confirming');
    btn.innerHTML = `${icon('circle-question')}<span>${confirmLabel}</span>`;
    timer = setTimeout(idle, 3000);
  });
  return btn;
}

export function button({ label, iconName, className = '', title = '', onClick }) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = `btn ${className}`;
  btn.title = title;
  btn.innerHTML = `${icon(iconName)}<span>${label}</span>`;
  btn.addEventListener('click', onClick);
  return btn;
}

export function section(title, iconName) {
  const el = document.createElement('div');
  el.className = 'group';
  el.innerHTML = `<h3 class="group-title">${iconName ? icon(iconName) : ''}${title}</h3>`;
  return el;
}
