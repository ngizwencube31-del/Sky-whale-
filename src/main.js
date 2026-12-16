import { App } from './app.js';

/** Last-resort banner: a crash must never leave the player on a dead screen. */
function showFatal(message) {
  let banner = document.getElementById('fatal-error');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'fatal-error';
    banner.style.cssText = [
      'position:fixed', 'left:50%', 'bottom:24px', 'transform:translateX(-50%)',
      'z-index:9999', 'max-width:min(680px,92vw)', 'padding:14px 18px',
      'border-radius:10px', 'border:1px solid rgba(224,47,47,0.7)',
      'background:rgba(14,6,10,0.96)', 'color:#ffd9df', 'font:13px/1.5 ui-monospace,monospace',
      'box-shadow:0 18px 50px rgba(0,0,0,0.6)', 'cursor:pointer',
    ].join(';');
    banner.addEventListener('click', () => banner.remove());
    document.body.appendChild(banner);
  }
  banner.textContent = `Something broke: ${message} — tap to dismiss.`;
}

function start() {
  try {
    const app = new App();
    app.boot();
    window.redhorizon = app;
  } catch (err) {
    console.error('RED HORIZON failed to boot', err);
    const hint = document.getElementById('boot-hint');
    if (hint) {
      hint.textContent = 'Could not start. Try another browser.';
      hint.style.color = '#ff8a8a';
    }
    showFatal(err?.message || String(err));
  }
}

window.addEventListener('error', (event) => {
  console.error('[uncaught]', event.error || event.message);
  showFatal(event.message || 'unexpected error');
});
window.addEventListener('unhandledrejection', (event) => {
  console.error('[unhandled promise]', event.reason);
  showFatal(event.reason?.message || String(event.reason));
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
