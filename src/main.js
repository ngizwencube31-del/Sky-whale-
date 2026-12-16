import { App } from './app.js';

/** Last-resort banner: a crash inside a match must not leave a black screen. */
function showFatal(message) {
  let banner = document.getElementById('fatal-error');
  if (!banner) {
    banner = document.createElement('div');
    banner.id = 'fatal-error';
    banner.style.cssText = [
      'position:fixed', 'left:50%', 'bottom:24px', 'transform:translateX(-50%)',
      'z-index:9999', 'max-width:min(680px,92vw)', 'padding:14px 18px',
      'border-radius:12px', 'border:1px solid rgba(255,92,110,0.6)',
      'background:rgba(18,6,12,0.94)', 'color:#ffd9df', 'font:13px/1.5 ui-monospace,monospace',
      'box-shadow:0 18px 50px rgba(0,0,0,0.6)',
    ].join(';');
    banner.addEventListener('click', () => banner.remove());
    document.body.appendChild(banner);
  }
  banner.textContent = `Something broke: ${message} — click to dismiss.`;
}

function start() {
  try {
    const app = new App();
    app.boot();
    window.skywhale = app;
  } catch (err) {
    console.error('SkyWhale Arcade failed to boot', err);
    const hint = document.getElementById('boot-hint');
    if (hint) {
      hint.textContent = 'WebGL could not start. Try another browser, or enable hardware acceleration.';
      hint.style.color = '#ff8a8a';
    }
    showFatal(err?.message || String(err));
  }
}

// Anything that escapes a game loop still tells the player what happened.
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
