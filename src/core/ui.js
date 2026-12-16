/** Tiny DOM helpers for menus, HUD, dialogue, brackets and results. */

const overlay = () => document.getElementById('ui');
const hudRoot = () => document.getElementById('hud');

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

/** Replace the overlay with a full screen. Returns the root element. */
export function setScreen(html, className = 'screen') {
  const root = overlay();
  root.innerHTML = `<div class="${className}">${html}</div>`;
  return root.firstElementChild;
}

export function setScreenEl(el) {
  const root = overlay();
  root.innerHTML = '';
  root.appendChild(el);
  return el;
}

export function clearScreen() { overlay().innerHTML = ''; }

export function setHud(html) {
  const el = hudRoot();
  el.innerHTML = html;
  return el;
}

export function clearHud() { hudRoot().innerHTML = ''; }

export function qs(sel, root = document) { return root.querySelector(sel); }
export function qsa(sel, root = document) { return Array.from(root.querySelectorAll(sel)); }

/** Delegate clicks: on(root, 'click', '[data-act]', handler). */
export function on(root, event, selector, handler) {
  const listener = (e) => {
    const target = e.target.closest(selector);
    if (target && root.contains(target)) handler(target, e);
  };
  root.addEventListener(event, listener);
  return () => root.removeEventListener(event, listener);
}

export function bindActions(root, handlers) {
  for (const [action, fn] of Object.entries(handlers)) {
    on(root, 'click', `[data-act="${action}"]`, fn);
  }
}

let toastTimer = null;
export function toast(message, ms = 1700) {
  const existing = document.querySelector('.toast');
  if (existing) existing.remove();
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  overlay().appendChild(el);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.remove(), ms);
}

/** Big centred arcade callout: ROUND 1, FIGHT!, K.O. … */
export function callout(text, { color = '#fff', small = false, time = 900 } = {}) {
  const el = document.createElement('div');
  el.className = `callout${small ? ' small' : ''}`;
  el.style.color = color;
  el.textContent = text;
  hudRoot().appendChild(el);
  setTimeout(() => el.classList.add('flash-out'), Math.max(120, time - 380));
  setTimeout(() => el.remove(), time + 60);
  return el;
}

export function comboBadge(count) {
  const el = document.querySelector('.combo');
  if (!el) return;
  if (count >= 2) {
    el.innerHTML = `${count}<small>HIT COMBO</small>`;
    el.classList.add('show');
  } else {
    el.classList.remove('show');
  }
}

export function formatTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function fmtLap(n, total = 3) { return `${Math.min(n, total)}/${total}`; }

/** Vertical letterbox used for cutscenes. */
export function cinema(enabled) {
  document.getElementById('vignette').style.opacity = on ? '1' : '1';
  document.body.classList.toggle('cinema', on);
}
