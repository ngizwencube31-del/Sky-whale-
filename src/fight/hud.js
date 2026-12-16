/**
 * Arcade HUD: chunky yellow health bars, round pips, a 99-second timer and a
 * segmented super meter — the 1991 cabinet layout, redrawn with ink outlines.
 */

const FONT = '"Arial Black", "Helvetica Neue", Impact, system-ui, sans-serif';

/** Health bar with a lagging "damage ghost" underneath. */
function healthBar(ctx, x, y, w, h, ratio, ghost, flip) {
  ctx.save();
  ctx.translate(x, y);
  if (flip) { ctx.translate(w, 0); ctx.scale(-1, 1); }

  // frame
  ctx.fillStyle = '#0b0810';
  ctx.fillRect(-4, -4, w + 8, h + 8);
  ctx.fillStyle = '#2a1f2e';
  ctx.fillRect(0, 0, w, h);

  // ghost (damage recently taken)
  ctx.fillStyle = '#b0263a';
  ctx.fillRect(0, 0, w * Math.max(ratio, ghost), h);

  // fill
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, ratio > 0.28 ? '#ffe259' : '#ff8a3d');
  g.addColorStop(0.5, ratio > 0.28 ? '#ffb02e' : '#e04a20');
  g.addColorStop(1, ratio > 0.28 ? '#c9761a' : '#8a2410');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w * ratio, h);

  // highlight strip
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  ctx.fillRect(0, 2, w * ratio, h * 0.22);
  ctx.restore();
}

function roundPips(ctx, x, y, wins, need, flip) {
  for (let i = 0; i < need; i += 1) {
    const px = flip ? x - i * 22 : x + i * 22;
    ctx.beginPath();
    ctx.arc(px, y, 7, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? '#ffd166' : 'rgba(255,255,255,0.14)';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#0b0810';
    ctx.stroke();
  }
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('./sim.js').Match} match
 * @param {{w:number,h:number}} view
 * @param {{ghost:number[], combo:number[], tier:string}} ui
 */
export function drawHud(ctx, match, view, ui) {
  const { w, h } = view;
  const [p1, p2] = match.fighters;
  const barW = Math.min(360, w * 0.34);
  const barH = 22;
  const top = 26;

  ctx.save();
  ctx.lineJoin = 'round';

  healthBar(ctx, 26, top, barW, barH, p1.health / p1.fullHealth, ui.ghost[0], false);
  healthBar(ctx, w - 26 - barW, top, barW, barH, p2.health / p2.fullHealth, ui.ghost[1], true);

  // names + round pips
  ctx.font = `700 ${Math.round(h * 0.026)}px ${FONT}`;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f6ecd8';
  ctx.fillText(p1.def.name, 28, top + barH + 18);
  ctx.textAlign = 'right';
  ctx.fillText(p2.def.name, w - 28, top + barH + 18);

  roundPips(ctx, 28, top + barH + 42, match.wins[0], match.roundsToWin, false);
  roundPips(ctx, w - 28, top + barH + 42, match.wins[1], match.roundsToWin, true);

  // timer
  const seconds = Math.ceil(match.timeLeft / 60);
  ctx.textAlign = 'center';
  ctx.font = `900 ${Math.round(h * 0.072)}px ${FONT}`;
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#0b0810';
  ctx.fillStyle = seconds <= 10 ? '#ff6b5a' : '#ffe6a8';
  const timerText = String(Math.max(0, seconds)).padStart(2, '0');
  ctx.strokeText(timerText, w / 2, top + barH + 12);
  ctx.fillText(timerText, w / 2, top + barH + 12);

  // super meters
  const mw = Math.min(240, w * 0.22);
  for (const [i, f] of match.fighters.entries()) {
    const x = i === 0 ? 26 : w - 26 - mw;
    const y = h - 34;
    ctx.fillStyle = '#0b0810';
    ctx.fillRect(x - 3, y - 3, mw + 6, 16);
    ctx.fillStyle = '#241a2c';
    ctx.fillRect(x, y, mw, 10);
    const levels = Math.floor(f.meter / 100);
    const partial = (f.meter % 100) / 100;
    for (let l = 0; l < 3; l += 1) {
      const segW = mw / 3 - 2;
      const sx = x + l * (mw / 3) + 1;
      let fill = 0;
      if (l < levels) fill = 1;
      else if (l === levels) fill = partial;
      const col = l === 0 ? '#39d6ff' : l === 1 ? '#ffd166' : '#ff5a8a';
      ctx.fillStyle = fill > 0 ? col : 'rgba(255,255,255,0.05)';
      ctx.fillRect(sx, y + 1, segW * fill, 8);
    }
    ctx.font = `700 ${Math.round(h * 0.018)}px ${FONT}`;
    ctx.fillStyle = 'rgba(246,236,216,0.7)';
    ctx.textAlign = i === 0 ? 'left' : 'right';
    ctx.fillText(levels >= 3 ? 'SUPER MAX' : 'SUPER', i === 0 ? x : x + mw, y - 10);
  }

  // combo counter
  for (const [i, count] of match.combo.entries()) {
    if (count < 2) continue;
    const x = i === 0 ? w * 0.18 : w * 0.82;
    ctx.textAlign = 'center';
    ctx.font = `900 ${Math.round(h * 0.05)}px ${FONT}`;
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0b0810';
    ctx.fillStyle = i === 0 ? '#ffd166' : '#ff8a8a';
    ctx.strokeText(`${count} HITS`, x, h * 0.3);
    ctx.fillText(`${count} HITS`, x, h * 0.3);
  }

  // difficulty / mode tag
  ctx.textAlign = 'center';
  ctx.font = `700 ${Math.round(h * 0.016)}px ${FONT}`;
  ctx.fillStyle = 'rgba(246,236,216,0.5)';
  if (ui.tier) ctx.fillText(ui.tier, w / 2, h - 14);

  ctx.restore();
}

/** Big manga-style announcement text (`ROUND 1`, `FIGHT!`, `K.O.`). */
export function drawBanner(ctx, view, text, sub, t, color = '#ffe6a8') {
  const { w, h } = view;
  const pop = Math.min(1, t * 6);
  const scale = 0.7 + pop * 0.35;
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round(h * 0.13)}px ${FONT}`;
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#0b0810';
  ctx.strokeText(text, 0, 0);
  const g = ctx.createLinearGradient(0, -h * 0.08, 0, h * 0.08);
  g.addColorStop(0, '#fff6e0');
  g.addColorStop(0.55, color);
  g.addColorStop(1, '#c9761a');
  ctx.fillStyle = g;
  ctx.fillText(text, 0, 0);
  if (sub) {
    ctx.font = `700 ${Math.round(h * 0.03)}px ${FONT}`;
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#0b0810';
    ctx.strokeText(sub, 0, h * 0.1);
    ctx.fillStyle = '#f6ecd8';
    ctx.fillText(sub, 0, h * 0.1);
  }
  ctx.restore();
}
