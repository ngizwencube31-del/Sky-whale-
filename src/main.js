import { App } from './app.js';

/** Entry point: build the app shell, boot the engine, hand control to the menus. */
function start() {
  try {
    const app = new App();
    app.boot();
    window.skywhale = app;
  } catch (err) {
    console.error('SkyWhale Arcade failed to boot', err);
    const hint = document.getElementById('boot-hint');
    if (hint) {
      hint.textContent = 'WebGL could not start. Try a different browser or enable hardware acceleration.';
      hint.style.color = '#ff8a8a';
    }
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', start, { once: true });
} else {
  start();
}
