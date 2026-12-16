/**
 * Stage backdrops: painted manga panels with parallax.
 *
 * If a painted image has been loaded for the stage it is used as the far layer
 * and the procedural silhouettes are skipped; otherwise the code paints the
 * whole panel. That keeps the game playable before any art download finishes.
 */

const cache = new Map();

function hash(seed) {
  let h = seed * 2654435761 % 4294967296;
  return () => {
    h = (h * 1664525 + 1013904223) % 4294967296;
    return h / 4294967296;
  };
}

/** Deterministic silhouette skyline for a stage motif. */
function skyline(motif, seed) {
  const rnd = hash(seed);
  const shapes = [];
  if (motif === 'temple') {
    for (let i = 0; i < 7; i += 1) shapes.push({ x: -0.62 + i * 0.2, w: 0.06 + rnd() * 0.03, h: 0.16 + rnd() * 0.1, pagoda: i % 2 === 0 });
  } else if (motif === 'docks') {
    for (let i = 0; i < 9; i += 1) shapes.push({ x: -0.7 + i * 0.18, w: 0.03, h: 0.2 + rnd() * 0.16, crane: i % 3 === 0 });
  } else if (motif === 'fortress') {
    for (let i = 0; i < 5; i += 1) shapes.push({ x: -0.55 + i * 0.28, w: 0.14, h: 0.26 + rnd() * 0.12, tower: true });
  } else {
    for (let i = 0; i < 8; i += 1) shapes.push({ x: -0.8 + i * 0.22, w: 0.09, h: 0.12 + rnd() * 0.08, arch: true });
  }
  return shapes;
}

/**
 * @param {import('./data.js').StageDef} def
 */
export function buildStage(def) {
  const key = def.id;
  if (cache.has(key)) return cache.get(key);
  const stage = {
    def,
    shapes: skyline(def.motif, def.id.length * 37 + def.name.length),
    rnd: hash(def.name.length * 977),
    crowd: Array.from({ length: 46 }, (_, i) => ({
      x: i / 46 + (hash(i + 7)() - 0.5) * 0.01,
      h: 0.035 + hash(i + 3)() * 0.03,
      phase: hash(i + 11)() * Math.PI * 2,
    })),
    image: null,
  };
  cache.set(key, stage);
  return stage;
}

function drawHalftoneSun(ctx, x, y, r, color, alpha) {
  ctx.save();
  const g = ctx.createRadialGradient(x, y, r * 0.2, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  // dot screen over the disc
  ctx.globalAlpha = alpha * 0.5;
  ctx.fillStyle = '#000';
  for (let i = 0; i < 90; i += 1) {
    const a = (i / 90) * Math.PI * 2;
    const rr = r * (0.35 + (i % 7) / 12);
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr, 1.4 + (i % 3), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/**
 * Draw the full backdrop.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{w:number,h:number}} view
 * @param {{x:number, zoom:number, groundY:number}} cam
 * @param {ReturnType<typeof buildStage>} stage
 * @param {number} time seconds
 */
export function drawStage(ctx, view, cam, stage, time) {
  const { w, h } = view;
  const def = stage.def;
  const horizon = cam.groundY - 150 * cam.zoom;

  // ---- sky
  const sky = ctx.createLinearGradient(0, 0, 0, horizon + 40);
  sky.addColorStop(0, def.sky[0]);
  sky.addColorStop(0.55, def.sky[1]);
  sky.addColorStop(1, def.sky[2]);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, horizon + 40);

  // ---- painted panel, if the art loaded
  if (stage.image?.complete && stage.image.naturalWidth) {
    const iw = stage.image.naturalWidth;
    const ih = stage.image.naturalHeight;
    const scale = Math.max(w / iw, (h * 0.9) / ih);
    // Anchor the painted floor to the fighting line so the fighters stand on it.
    const dx = -(iw * scale - w) / 2 - cam.x * 0.05 * cam.zoom;
    const dy = cam.groundY + 40 * cam.zoom - ih * scale;
    ctx.drawImage(stage.image, dx, dy, iw * scale, ih * scale);

    // Darken the very bottom so the HUD and feet read against the panel.
    const fade = ctx.createLinearGradient(0, cam.groundY - 60 * cam.zoom, 0, h);
    fade.addColorStop(0, 'rgba(10,7,16,0)');
    fade.addColorStop(1, 'rgba(10,7,16,0.85)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, cam.groundY - 60 * cam.zoom, w, h - cam.groundY + 60 * cam.zoom);

    // Accent glow along the fighting line ties the panel to the HUD colour.
    const line = ctx.createLinearGradient(0, cam.groundY - 14, 0, cam.groundY + 10);
    line.addColorStop(0, 'rgba(0,0,0,0)');
    line.addColorStop(0.5, def.accent);
    line.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = 0.28 + Math.sin(time * 2) * 0.04;
    ctx.fillStyle = line;
    ctx.fillRect(0, cam.groundY - 14, w, 24);
    ctx.globalAlpha = 1;
    return;
  }

  // ---- sun / moon
  drawHalftoneSun(ctx, w * 0.68 - cam.x * 0.02, horizon - h * 0.24, h * 0.2, def.haze, 0.85);

  // ---- distant skyline
  const bandY = horizon - 4;
  ctx.save();
  ctx.globalAlpha = 0.92;
  ctx.fillStyle = def.sky[0];
  ctx.strokeStyle = '#0b0710';
  ctx.lineWidth = 2.5;
  for (const s of stage.shapes) {
    const bw = w * s.w;
    const bh = h * s.h;
    const bx = w / 2 + (s.x * w) - cam.x * 0.08 - bw / 2;
    ctx.beginPath();
    ctx.rect(bx, bandY - bh, bw, bh);
    ctx.fill();
    ctx.stroke();
    if (s.pagoda) {
      // stacked roofs
      for (let i = 0; i < 3; i += 1) {
        const rw = bw * (1.25 - i * 0.25);
        ctx.beginPath();
        ctx.moveTo(bx - rw * 0.2, bandY - bh - i * bh * 0.28);
        ctx.lineTo(bx + bw + rw * 0.2, bandY - bh - i * bh * 0.28);
        ctx.stroke();
      }
    }
    if (s.crane) {
      ctx.beginPath();
      ctx.moveTo(bx + bw / 2, bandY - bh);
      ctx.lineTo(bx + bw / 2 + bw * 4, bandY - bh - bw);
      ctx.stroke();
    }
    if (s.tower) {
      ctx.beginPath();
      ctx.rect(bx + bw * 0.2, bandY - bh - bh * 0.25, bw * 0.6, bh * 0.25);
      ctx.stroke();
    }
    if (s.arch) {
      ctx.beginPath();
      ctx.arc(bx + bw / 2, bandY - bh, bw * 0.42, Math.PI, 0);
      ctx.stroke();
    }
  }
  ctx.restore();

  // ---- haze band
  const haze = ctx.createLinearGradient(0, bandY - h * 0.22, 0, bandY + 10);
  haze.addColorStop(0, 'rgba(0,0,0,0)');
  haze.addColorStop(0.6, def.haze);
  haze.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.28;
  ctx.fillStyle = haze;
  ctx.fillRect(0, bandY - h * 0.22, w, h * 0.24);
  ctx.globalAlpha = 1;

  // ---- crowd silhouettes
  if (def.crowd) {
    ctx.fillStyle = '#120b16';
    for (const c of stage.crowd) {
      const bob = Math.sin(time * 3 + c.phase) * 2.5;
      const x = w * c.x - cam.x * 0.16;
      const bh = h * c.h;
      ctx.beginPath();
      ctx.arc(x, bandY - bh + bob, bh * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - bh * 0.3, bandY - bh * 0.7 + bob, bh * 0.6, bh);
    }
  }

  drawGround(ctx, view, cam, def, time);
}

function drawGround(ctx, view, cam, def, time) {
  const { w, h } = view;
  const gy = cam.groundY;

  const ground = ctx.createLinearGradient(0, gy - 20, 0, h);
  ground.addColorStop(0, '#241826');
  ground.addColorStop(0.35, '#160f19');
  ground.addColorStop(1, '#0a0710');
  ctx.fillStyle = ground;
  ctx.fillRect(0, gy - 16, w, h - gy + 16);

  // perspective lines, scrolling with the camera
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.lineWidth = 1.5;
  for (let i = -12; i <= 12; i += 1) {
    const x0 = w / 2 + i * 92 - (cam.x * 0.6) % 92;
    ctx.beginPath();
    ctx.moveTo(w / 2 + (x0 - w / 2) * 0.35, gy - 6);
    ctx.lineTo(w / 2 + (x0 - w / 2) * 2.2, h);
    ctx.stroke();
  }
  for (let i = 0; i < 5; i += 1) {
    const y = gy + 8 + i * i * 7 + i * 10;
    ctx.globalAlpha = 0.12 - i * 0.015;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  ctx.restore();

  // accent glow along the fighting line
  const glow = ctx.createLinearGradient(0, gy - 18, 0, gy + 8);
  glow.addColorStop(0, 'rgba(0,0,0,0)');
  glow.addColorStop(0.55, def.accent);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = 0.35 + Math.sin(time * 2) * 0.05;
  ctx.fillStyle = glow;
  ctx.fillRect(0, gy - 18, w, 26);
  ctx.globalAlpha = 1;

  // ink splatter foreground corners
  ctx.fillStyle = '#08050c';
  ctx.beginPath();
  ctx.moveTo(0, view.h);
  ctx.lineTo(0, view.h - 46);
  ctx.quadraticCurveTo(w * 0.12, view.h - 28, w * 0.2, view.h);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, view.h);
  ctx.lineTo(w, view.h - 40);
  ctx.quadraticCurveTo(w * 0.88, view.h - 22, w * 0.82, view.h);
  ctx.closePath();
  ctx.fill();
}
