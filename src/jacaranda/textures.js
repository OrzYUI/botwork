import * as THREE from 'three';
import {
  createRNG,
  makeCanvas,
  canvasTexture,
  roundedRectPath,
  drawLeaf,
  drawTrumpet,
  seededNoise2D,
  lerp,
  clamp,
} from './util.js';

const C = {
  ink: '#3c3545',
  plum: '#5d4a69',
  mauve: '#9477ad',
  lilac: '#b7a0cd',
  pale: '#e7deea',
  cream: '#f0e9df',
  cream2: '#e7ddcf',
  apricot: '#d9a98f',
  indigo: '#3b3c54',
  blue: '#8495b8',
};

function addPaperGrain(ctx, w, h, rng, amount = 0.055) {
  const n = Math.floor((w * h) / 185);
  for (let i = 0; i < n; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const a = rng.range(0.015, amount);
    const v = rng.chance(0.5) ? 55 : 255;
    ctx.fillStyle = `rgba(${v},${v},${v},${a})`;
    ctx.fillRect(x, y, rng.range(0.5, 2.2), rng.range(0.4, 1.5));
  }
}

function addVignette(ctx, w, h, color = '58,47,62', strength = 0.12) {
  const g = ctx.createRadialGradient(w / 2, h * 0.46, Math.min(w, h) * 0.18, w / 2, h * 0.5, Math.max(w, h) * 0.72);
  g.addColorStop(0, `rgba(${color},0)`);
  g.addColorStop(0.7, `rgba(${color},${strength * 0.35})`);
  g.addColorStop(1, `rgba(${color},${strength})`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function drawBranchOnCanvas(ctx, x0, y0, x1, y1, width, rng, color = '#463a3d') {
  const cx = lerp(x0, x1, 0.5) + rng.range(-w * 0.08, w * 0.08);
  const cy = lerp(y0, y1, 0.5) + rng.range(-h * 0.04, h * 0.04);
  ctx.strokeStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.stroke();
  return { cx, cy };
}

/* ------------------------------------------------------------------ */
/* The wooden plinth                                                  */
/* ------------------------------------------------------------------ */

function makeWoodTexture(renderer) {
  const w = 1024;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(1206);

  const base = ctx.createLinearGradient(0, 0, 0, h);
  base.addColorStop(0, '#806f63');
  base.addColorStop(0.48, '#756358');
  base.addColorStop(0.52, '#67584f');
  base.addColorStop(1, '#78675c');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);

  for (let i = 0; i < 160; i++) {
    const y = rng.range(0, h);
    const alpha = rng.range(0.02, 0.12);
    ctx.strokeStyle = rng.chance(0.58)
      ? `rgba(45,34,29,${alpha})`
      : `rgba(216,198,177,${alpha * 0.8})`;
    ctx.lineWidth = rng.range(0.5, 2.4);
    ctx.beginPath();
    let x = -20;
    let yy = y;
    ctx.moveTo(x, yy);
    while (x < w + 20) {
      x += rng.range(18, 70);
      yy += rng.range(-2.2, 2.2);
      ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // long, quiet grain lines
  for (let i = 0; i < 22; i++) {
    const y = rng.range(8, h - 8);
    ctx.strokeStyle = `rgba(42,29,26,${rng.range(0.04, 0.13)})`;
    ctx.lineWidth = rng.range(0.6, 1.5);
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= w; x += 32) {
      ctx.lineTo(x, y + Math.sin(x * 0.009 + i) * rng.range(1.2, 3.8));
    }
    ctx.stroke();
  }

  // knots
  for (let i = 0; i < 5; i++) {
    const x = rng.range(80, w - 80);
    const y = rng.range(30, h - 30);
    for (let r = 1; r <= 4; r++) {
      ctx.strokeStyle = `rgba(49,34,27,${0.16 - r * 0.022})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 8.5, r * 3.4, 0.08, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // two subtle horizontal joints in the plinth face
  for (let py = 0; py < h; py += h / 2) {
    const g = ctx.createLinearGradient(0, py - 4, 0, py + 5);
    g.addColorStop(0, 'rgba(39,27,23,0)');
    g.addColorStop(0.55, 'rgba(39,27,23,0.35)');
    g.addColorStop(1, 'rgba(224,207,188,0.08)');
    ctx.fillStyle = g;
    ctx.fillRect(0, py - 4, w, 9);
  }

  addPaperGrain(ctx, w, h, rng, 0.045);
  const tex = canvasTexture(c, renderer, { wrap: true });
  tex.repeat.set(2.3, 1);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Pavement, asphalt, stone                                           */
/* ------------------------------------------------------------------ */

function makeSidewalkTexture(renderer) {
  const w = 2048;
  const h = 704;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(40425);

  ctx.fillStyle = '#aaa297';
  ctx.fillRect(0, 0, w, h);

  // staggered greige pavers
  const tileW = 100;
  const tileH = 54;
  for (let row = -1; row < h / tileH + 1; row++) {
    const offset = (row % 2) * (tileW / 2);
    for (let col = -1; col < w / tileW + 1; col++) {
      const x = col * tileW + offset;
      const y = row * tileH;
      const n = rng.next();
      const shade = Math.floor(190 + n * 22);
      ctx.fillStyle = `rgb(${shade},${shade - 6 + rng.range(-3, 3)},${shade - 17 + rng.range(-4, 2)})`;
      ctx.fillRect(x + 1.4, y + 1.4, tileW - 2.8, tileH - 2.8);

      // cloudy stone mottling
      const mg = ctx.createRadialGradient(
        x + rng.range(15, tileW - 15),
        y + rng.range(10, tileH - 10),
        1,
        x + tileW / 2,
        y + tileH / 2,
        tileW * 0.72,
      );
      mg.addColorStop(0, `rgba(255,250,240,${rng.range(0.02, 0.09)})`);
      mg.addColorStop(0.7, 'rgba(90,80,74,0.02)');
      mg.addColorStop(1, 'rgba(90,80,74,0.06)');
      ctx.fillStyle = mg;
      ctx.fillRect(x + 2, y + 2, tileW - 4, tileH - 4);
    }
  }

  // grout shadows and fine dirt
  const vg = ctx.createLinearGradient(0, 0, 0, h);
  vg.addColorStop(0, 'rgba(255,255,255,0.04)');
  vg.addColorStop(0.8, 'rgba(118,107,98,0.05)');
  vg.addColorStop(1, 'rgba(82,73,68,0.17)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  // occasional cracks
  for (let i = 0; i < 22; i++) {
    let x = rng.range(0, w);
    let y = rng.range(0, h);
    ctx.strokeStyle = `rgba(92,84,78,${rng.range(0.08, 0.18)})`;
    ctx.lineWidth = rng.range(0.5, 1.1);
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let k = 0; k < rng.int(2, 5); k++) {
      x += rng.range(-34, 34);
      y += rng.range(-10, 14);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  addPaperGrain(ctx, w, h, rng, 0.065);
  const tex = canvasTexture(c, renderer);
  return tex;
}

function makeAsphaltTexture(renderer) {
  const w = 2048;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(7719);

  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#3d4757');
  g.addColorStop(0.42, '#343e4d');
  g.addColorStop(1, '#2e3745');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // aggregate
  for (let i = 0; i < 14500; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const a = rng.range(0.025, 0.13);
    const light = rng.chance(0.55);
    ctx.fillStyle = light ? `rgba(200,204,210,${a})` : `rgba(14,18,27,${a})`;
    const s = rng.range(0.5, 2.2);
    ctx.fillRect(x, y, s, s * rng.range(0.65, 1.4));
  }

  // faint bands left by tyres
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 8; i++) {
    const y = rng.range(40, h - 40);
    const lg = ctx.createLinearGradient(0, y, 0, y + rng.range(14, 38));
    lg.addColorStop(0, 'rgba(10,13,21,0)');
    lg.addColorStop(0.5, 'rgba(12,15,23,0.45)');
    lg.addColorStop(1, 'rgba(12,15,23,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, y, w, 40);
  }
  ctx.restore();

  // tiny repaired seams
  for (let i = 0; i < 5; i++) {
    ctx.strokeStyle = 'rgba(16,21,30,0.22)';
    ctx.lineWidth = rng.range(1, 3);
    ctx.beginPath();
    let x = rng.range(0, w);
    let y = rng.range(20, h - 20);
    ctx.moveTo(x, y);
    for (let k = 0; k < 7; k++) {
      x += rng.range(20, 90);
      y += rng.range(-8, 8);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  addPaperGrain(ctx, w, h, rng, 0.035);
  return canvasTexture(c, renderer);
}

function makeStoneTexture(renderer) {
  const w = 512;
  const h = 128;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(912);
  ctx.fillStyle = '#c9c2b6';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 700; i++) {
    ctx.fillStyle = rng.chance(0.5) ? 'rgba(255,255,255,0.045)' : 'rgba(90,82,75,0.055)';
    ctx.fillRect(rng.range(0, w), rng.range(0, h), rng.range(0.5, 3), rng.range(0.5, 2));
  }
  for (let i = 0; i < 14; i++) {
    ctx.strokeStyle = `rgba(100,91,83,${rng.range(0.03, 0.1)})`;
    ctx.beginPath();
    let x = rng.range(0, w);
    let y = rng.range(0, h);
    ctx.moveTo(x, y);
    for (let k = 0; k < 4; k++) {
      x += rng.range(-30, 30);
      y += rng.range(-6, 6);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  return canvasTexture(c, renderer, { wrap: true });
}

function makeBarkTexture(renderer) {
  const w = 512;
  const h = 1024;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(33117);
  const g = ctx.createLinearGradient(0, 0, w, 0);
  g.addColorStop(0, '#5c4740');
  g.addColorStop(0.32, '#6c5449');
  g.addColorStop(0.6, '#503b37');
  g.addColorStop(1, '#624a43');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // long, broken vertical bark plates
  for (let i = 0; i < 210; i++) {
    const x = rng.range(0, w);
    const y = rng.range(-50, h);
    const len = rng.range(50, 260);
    const sway = rng.range(-10, 10);
    ctx.strokeStyle = rng.chance(0.55)
      ? `rgba(27,19,18,${rng.range(0.1, 0.34)})`
      : `rgba(181,151,122,${rng.range(0.05, 0.2)})`;
    ctx.lineWidth = rng.range(1, 5.5);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + sway, y + len * 0.33, x - sway * 0.7, y + len * 0.66, x + rng.range(-8, 8), y + len);
    ctx.stroke();
  }

  // shallow horizontal cracks
  for (let i = 0; i < 55; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    ctx.strokeStyle = `rgba(26,18,17,${rng.range(0.14, 0.34)})`;
    ctx.lineWidth = rng.range(0.5, 1.7);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rng.range(6, 28), y + rng.range(-3, 4));
    ctx.stroke();
  }
  // a few soft, worn highlights running down the trunk
  for (let i = 0; i < 22; i++) {
    const x = rng.range(0, w);
    const y = rng.range(-60, h);
    const len = rng.range(80, 320);
    const grad = ctx.createLinearGradient(x, y, x, y + len);
    grad.addColorStop(0, 'rgba(204,176,146,0)');
    grad.addColorStop(0.4, `rgba(204,176,146,${rng.range(0.04, 0.12)})`);
    grad.addColorStop(1, 'rgba(204,176,146,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x, y, rng.range(1.5, 7), len);
  }

  // pale lichen / dry patches, kept very subtle
  for (let i = 0; i < 24; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    const r = rng.range(2, 13);
    const lg = ctx.createRadialGradient(x, y, 0, x, y, r);
    lg.addColorStop(0, `rgba(156,146,124,${rng.range(0.03, 0.1)})`);
    lg.addColorStop(1, 'rgba(156,146,124,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  addPaperGrain(ctx, w, h, rng, 0.03);
  const tex = canvasTexture(c, renderer, { wrap: true });
  tex.repeat.set(1, 2.4);
  return tex;
}

/* ------------------------------------------------------------------ */
/* Soft ground decals                                                 */
/* ------------------------------------------------------------------ */

function makeDappleTexture(renderer) {
  const size = 1024;
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = createRNG(8271);
  ctx.clearRect(0, 0, size, size);
  // a broad, soft canopy shade under the whole grove, then the broken
  // patches of leaf and blossom shadow on top
  const base = ctx.createRadialGradient(size / 2, size * 0.46, size * 0.05, size / 2, size * 0.5, size * 0.54);
  base.addColorStop(0, 'rgba(52,38,60,0.27)');
  base.addColorStop(0.54, 'rgba(52,38,60,0.2)');
  base.addColorStop(0.84, 'rgba(52,38,60,0.08)');
  base.addColorStop(1, 'rgba(52,38,60,0)');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  // areas of deep, soft shade
  for (let i = 0; i < 170; i++) {
    const x = size / 2 + rng.range(-470, 470);
    const y = size / 2 + rng.range(-430, 430);
    const rx = rng.range(22, 120);
    const ry = rx * rng.range(0.35, 1.0);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    const a = rng.range(0.06, 0.3);
    g.addColorStop(0, `rgba(48,34,56,${a})`);
    g.addColorStop(0.52, `rgba(48,34,56,${a * 0.52})`);
    g.addColorStop(1, 'rgba(48,34,56,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // small leaf/petal-shaped shadows make the sunlight feel broken up
  for (let i = 0; i < 180; i++) {
    const x = rng.range(60, size - 60);
    const y = rng.range(60, size - 60);
    const rx = rng.range(3, 20);
    const ry = rx * rng.range(0.25, 0.7);
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    const a = rng.range(0.08, 0.4);
    g.addColorStop(0, `rgba(40,27,46,${a})`);
    g.addColorStop(0.6, `rgba(40,27,46,${a * 0.35})`);
    g.addColorStop(1, 'rgba(40,27,46,0)');
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rng.range(0, Math.PI));
    ctx.scale(1, ry / rx);
    ctx.translate(-x, -y);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  // tiny cut-outs of light where the blossoms part
  for (let i = 0; i < 96; i++) {
    const x = rng.range(100, size - 100);
    const y = rng.range(100, size - 100);
    const r = rng.range(4, 24);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(255,247,227,${rng.range(0.14, 0.36)})`);
    g.addColorStop(1, 'rgba(255,247,227,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // fade the whole decal gently at its perimeter so the shade never
  // becomes a visible rectangle under the trees
  ctx.globalCompositeOperation = 'destination-in';
  const fade = ctx.createRadialGradient(size / 2, size / 2, size * 0.18, size / 2, size / 2, size * 0.52);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.62, 'rgba(0,0,0,0.88)');
  fade.addColorStop(0.86, 'rgba(0,0,0,0.38)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'source-over';
  return canvasTexture(c, renderer, { srgb: true });
}

/* ------------------------------------------------------------------ */
/* Posters — painted canvases rather than external image assets       */
/* ------------------------------------------------------------------ */

function posterBase(w, h, context) {
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(context.seed);
  const g = ctx.createLinearGradient(0, 0, w, h);
  context.bg.forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // airy wash blooms
  for (let i = 0; i < 6; i++) {
    const x = rng.range(w * 0.1, w * 0.9);
    const y = rng.range(h * 0.1, h * 0.85);
    const r = rng.range(w * 0.15, w * 0.45);
    const rg = ctx.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, context.wash[i % context.wash.length]);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(0, 0, w, h);
  }

  addPaperGrain(ctx, w, h, rng, 0.075);
  return { c, ctx, rng };
}

function posterFrames(ctx, w, h, folio, ink = C.ink) {
  ctx.strokeStyle = ink;
  ctx.globalAlpha = 0.38;
  ctx.lineWidth = 1.4;
  ctx.strokeRect(w * 0.065, h * 0.038, w * 0.87, h * 0.924);
  ctx.globalAlpha = 0.16;
  ctx.strokeRect(w * 0.078, h * 0.047, w * 0.844, h * 0.906);
  ctx.globalAlpha = 1;

  ctx.fillStyle = ink;
  ctx.globalAlpha = 0.62;
  ctx.font = `500 ${Math.round(w * 0.027)}px Georgia, "Times New Roman", serif`;
  ctx.letterSpacing = `${w * 0.004}px`;
  ctx.fillText('KUNMING  /  APRIL', w * 0.095, h * 0.075);
  ctx.textAlign = 'right';
  ctx.fillText(folio, w * 0.902, h * 0.075);
  ctx.textAlign = 'left';
  ctx.globalAlpha = 1;
}

function makePosterOne(renderer) {
  const w = 900;
  const h = 1500;
  const { c, ctx, rng } = posterBase(w, h, {
    seed: 10426,
    bg: ['#e9e0d4', '#ddd2c9', '#cfc1c8'],
    wash: [
      'rgba(159,125,181,0.20)',
      'rgba(238,221,197,0.46)',
      'rgba(173,148,193,0.2)',
      'rgba(213,167,173,0.18)',
    ],
  });

  // enormous ghosted petal shape
  ctx.save();
  ctx.translate(w * 0.77, h * 0.57);
  ctx.rotate(-0.38);
  ctx.globalAlpha = 0.09;
  ctx.fillStyle = '#74568d';
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.21, h * 0.29, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  posterFrames(ctx, w, h, '01 / 03');

  // branch illustration behind the type
  ctx.save();
  ctx.globalAlpha = 0.88;
  const branch = [
    [w * 0.84, h * 0.94, w * 0.57, h * 0.55],
    [w * 0.57, h * 0.55, w * 0.23, h * 0.41],
    [w * 0.57, h * 0.55, w * 0.61, h * 0.16],
    [w * 0.43, h * 0.48, w * 0.14, h * 0.28],
    [w * 0.34, h * 0.45, w * 0.71, h * 0.31],
  ];
  for (const [x0, y0, x1, y1] of branch) {
    ctx.strokeStyle = 'rgba(63,48,48,0.7)';
    ctx.lineWidth = x0 > w * 0.8 ? 8 : 2.2;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.quadraticCurveTo((x0 + x1) / 2 + rng.range(-30, 30), (y0 + y1) / 2 + rng.range(-50, 50), x1, y1);
    ctx.stroke();
  }
  const blooms = [
    [0.57, 0.55, 1], [0.49, 0.48, 0.8], [0.63, 0.43, 0.9], [0.34, 0.42, 1.05],
    [0.26, 0.36, 0.7], [0.72, 0.32, 0.8], [0.6, 0.2, 0.82], [0.15, 0.26, 0.7],
    [0.78, 0.68, 0.7], [0.84, 0.83, 0.9], [0.68, 0.77, 0.74], [0.42, 0.65, 0.7],
  ];
  for (const [px, py, s] of blooms) {
    const n = Math.round(rng.range(4, 9));
    for (let k = 0; k < n; k++) {
      drawTrumpet(
        ctx,
        w * px + rng.range(-38, 38),
        h * py + rng.range(-44, 44),
        rng.range(1.4, 2.5) * s,
        rng.range(0, Math.PI * 2),
        rng.chance(0.2) ? 'rgba(218,180,207,0.55)' : 'rgba(146,113,171,0.5)',
        0.65,
      );
    }
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // type block
  ctx.fillStyle = C.ink;
  ctx.font = `300 ${Math.round(w * 0.054)}px "Microsoft YaHei", "PingFang SC", sans-serif`;
  ctx.letterSpacing = `${w * 0.012}px`;
  ctx.fillText('蓝花楹 · 花季手帖', w * 0.095, h * 0.165);
  ctx.letterSpacing = '0px';

  ctx.font = `400 ${Math.round(w * 0.135)}px "SimSun", "Songti SC", "STSong", serif`;
  ctx.fillStyle = C.ink;
  ctx.fillText('把四月', w * 0.09, h * 0.285);
  ctx.fillText('留在站台', w * 0.09, h * 0.41);

  ctx.font = `italic ${Math.round(w * 0.031)}px Georgia, "Times New Roman", serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.66)';
  ctx.fillText('a little spring, kept waiting', w * 0.095, h * 0.458);

  // fine rule + annotation
  ctx.strokeStyle = 'rgba(60,53,69,0.26)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.095, h * 0.49);
  ctx.lineTo(w * 0.41, h * 0.49);
  ctx.stroke();
  ctx.font = `400 ${Math.round(w * 0.024)}px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.62)';
  ctx.fillText('No. 07 / 教场中路', w * 0.095, h * 0.525);

  // lower note panel
  ctx.fillStyle = 'rgba(238,232,220,0.72)';
  ctx.fillRect(w * 0.095, h * 0.855, w * 0.49, h * 0.092);
  ctx.fillStyle = 'rgba(60,53,69,0.72)';
  ctx.font = `400 ${Math.round(w * 0.0235)}px "Microsoft YaHei", sans-serif`;
  ctx.fillText('花开花落，不过是一个下午的长度。', w * 0.122, h * 0.892);
  ctx.font = `italic ${Math.round(w * 0.0225)}px Georgia, serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.52)';
  ctx.fillText('Jacaranda mimosifolia', w * 0.122, h * 0.928);

  // vertical caption
  ctx.save();
  ctx.translate(w * 0.895, h * 0.18);
  ctx.rotate(Math.PI / 2);
  ctx.font = `400 ${Math.round(w * 0.023)}px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.43)';
  ctx.fillText('KUNMING  ·  25°02′N  ·  102°42′E', 0, 0);
  ctx.restore();

  addVignette(ctx, w, h);
  return canvasTexture(c, renderer);
}

function makePosterTwo(renderer) {
  const w = 900;
  const h = 1500;
  const { c, ctx, rng } = posterBase(w, h, {
    seed: 22018,
    bg: ['#ece3d5', '#e1d6cf', '#d6c8ce'],
    wash: [
      'rgba(149,120,177,0.18)',
      'rgba(238,211,188,0.42)',
      'rgba(194,160,185,0.2)',
      'rgba(167,184,199,0.12)',
    ],
  });

  posterFrames(ctx, w, h, '02 / 03');

  // sun disc
  const sun = ctx.createRadialGradient(w * 0.72, h * 0.33, 4, w * 0.72, h * 0.33, w * 0.22);
  sun.addColorStop(0, 'rgba(246,229,198,0.55)');
  sun.addColorStop(1, 'rgba(246,229,198,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = C.ink;
  ctx.font = `400 ${Math.round(w * 0.13)}px "SimSun", "Songti SC", serif`;
  ctx.fillText('花间', w * 0.09, h * 0.19);
  ctx.fillText('慢车', w * 0.09, h * 0.295);
  ctx.font = `italic ${Math.round(w * 0.029)}px Georgia, serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.62)';
  ctx.fillText('The slow bus through April', w * 0.095, h * 0.34);
  ctx.strokeStyle = 'rgba(60,53,69,0.25)';
  ctx.beginPath();
  ctx.moveTo(w * 0.095, h * 0.365);
  ctx.lineTo(w * 0.44, h * 0.365);
  ctx.stroke();

  // stylised bus illustration
  ctx.save();
  ctx.translate(w * 0.15, h * 0.46);
  ctx.rotate(-0.018);
  // shadow
  ctx.fillStyle = 'rgba(48,39,52,0.12)';
  ctx.beginPath();
  ctx.ellipse(w * 0.34, h * 0.1, w * 0.29, h * 0.017, 0, 0, Math.PI * 2);
  ctx.fill();
  // body
  const bx = w * 0.06;
  const by = -h * 0.105;
  const bw = w * 0.7;
  const bh = h * 0.16;
  ctx.fillStyle = '#9b8fae';
  roundedRectPath(ctx, bx, by, bw, bh, 22);
  ctx.fill();
  // lower cream stripe
  ctx.fillStyle = '#e6dccf';
  ctx.fillRect(bx + 7, by + bh * 0.6, bw - 14, bh * 0.18);
  // windows
  ctx.fillStyle = '#4d4c62';
  for (let i = 0; i < 5; i++) {
    roundedRectPath(ctx, bx + 34 + i * 92, by + 22, 71, bh * 0.42, 9);
    ctx.fill();
  }
  // upper rail
  ctx.strokeStyle = '#bcaa83';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(bx + 20, by + 1);
  ctx.lineTo(bx + 20, by - bh * 0.32);
  ctx.lineTo(bx + bw - 25, by - bh * 0.32);
  ctx.lineTo(bx + bw - 25, by + 1);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.moveTo(bx + 26 + i * ((bw - 52) / 7), by + 1);
    ctx.lineTo(bx + 26 + i * ((bw - 52) / 7), by - bh * 0.32);
    ctx.stroke();
  }
  // wheels
  ctx.fillStyle = '#3c3842';
  for (const wx of [bx + bw * 0.19, bx + bw * 0.8]) {
    ctx.beginPath();
    ctx.arc(wx, by + bh + 3, 26, 0, Math.PI * 2);
    ctx.fill();
  }
  // headlight
  ctx.fillStyle = '#d6b58e';
  ctx.beginPath();
  ctx.arc(bx + 9, by + bh * 0.56, 6, 0, Math.PI * 2);
  ctx.fill();
  // little lavender cloud on top
  for (let i = 0; i < 22; i++) {
    drawTrumpet(
      ctx,
      bx + rng.range(bw * 0.15, bw * 0.85),
      by - rng.range(0, bh * 0.38),
      rng.range(0.55, 1.25),
      rng.range(0, Math.PI * 2),
      i % 5 === 4 ? 'rgba(213,178,198,0.4)' : 'rgba(152,121,173,0.5)',
      0.9,
    );
  }
  ctx.restore();

  // route line / lower text
  ctx.fillStyle = 'rgba(60,53,69,0.78)';
  ctx.font = `400 ${Math.round(w * 0.027)}px "Microsoft YaHei", sans-serif`;
  ctx.fillText('教场中路', w * 0.1, h * 0.72);
  ctx.fillText('翠湖', w * 0.72, h * 0.72);
  ctx.strokeStyle = 'rgba(60,53,69,0.32)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(w * 0.1, h * 0.745);
  ctx.lineTo(w * 0.83, h * 0.745);
  ctx.stroke();
  for (let i = 0; i < 8; i++) {
    ctx.beginPath();
    ctx.arc(w * (0.1 + i * 0.104), h * 0.745, 2.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(60,53,69,0.44)';
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(w * 0.41, h * 0.745, 8, 0, Math.PI * 2);
  ctx.fillStyle = '#80668c';
  ctx.fill();
  ctx.fillStyle = '#f1e9dc';
  ctx.beginPath();
  ctx.arc(w * 0.41, h * 0.745, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = C.ink;
  ctx.font = `400 ${Math.round(w * 0.041)}px "SimSun", serif`;
  ctx.fillText('把车窗摇下来，让花香先上车。', w * 0.095, h * 0.825);
  ctx.font = `400 ${Math.round(w * 0.022)}px Georgia, serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.48)';
  ctx.fillText('2 路 · JACARANDA CITY TOUR · 每 20 分钟一班', w * 0.095, h * 0.858);

  // ticket-shaped mark
  ctx.strokeStyle = 'rgba(60,53,69,0.22)';
  ctx.strokeRect(w * 0.095, h * 0.885, w * 0.36, h * 0.045);
  ctx.font = `400 ${Math.round(w * 0.021)}px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.52)';
  ctx.fillText('花季限定 · 无需赶路', w * 0.118, h * 0.914);

  addVignette(ctx, w, h);
  return canvasTexture(c, renderer);
}

function makePosterThree(renderer) {
  const w = 900;
  const h = 1500;
  const { c, ctx, rng } = posterBase(w, h, {
    seed: 31209,
    bg: ['#ece4d7', '#e0d6ca', '#cdc5cf'],
    wash: [
      'rgba(221,195,174,0.3)',
      'rgba(165,135,180,0.18)',
      'rgba(225,207,200,0.38)',
      'rgba(147,160,183,0.1)',
    ],
  });

  posterFrames(ctx, w, h, '03 / 03');

  ctx.fillStyle = C.ink;
  ctx.font = `400 ${Math.round(w * 0.12)}px "SimSun", "Songti SC", serif`;
  ctx.fillText('给春天', w * 0.09, h * 0.2);
  ctx.fillText('的一封信', w * 0.09, h * 0.305);
  ctx.font = `italic ${Math.round(w * 0.03)}px Georgia, serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.58)';
  ctx.fillText('Letters left under the jacaranda', w * 0.095, h * 0.348);

  // envelope / letter composition
  ctx.save();
  ctx.translate(w * 0.12, h * 0.43);
  ctx.rotate(-0.045);
  ctx.fillStyle = 'rgba(48,38,45,0.11)';
  roundedRectPath(ctx, w * 0.06, h * 0.06, w * 0.63, h * 0.27, 8);
  ctx.fill();

  ctx.fillStyle = '#e6dccb';
  roundedRectPath(ctx, 0, 0, w * 0.65, h * 0.28, 7);
  ctx.fill();
  ctx.strokeStyle = 'rgba(81,66,67,0.25)';
  ctx.lineWidth = 1;
  ctx.stroke();

  // flap
  ctx.fillStyle = '#d8cabb';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.325, h * 0.155);
  ctx.lineTo(w * 0.65, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(81,66,67,0.23)';
  ctx.stroke();

  // address lines
  ctx.strokeStyle = 'rgba(80,65,66,0.24)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(w * 0.07, h * (0.185 + i * 0.028));
    ctx.lineTo(w * (0.36 + i * 0.03), h * (0.185 + i * 0.028));
    ctx.stroke();
  }
  // stamp
  ctx.fillStyle = '#d9c2cb';
  ctx.fillRect(w * 0.49, h * 0.055, w * 0.12, h * 0.11);
  ctx.strokeStyle = 'rgba(108,78,97,0.28)';
  ctx.strokeRect(w * 0.49, h * 0.055, w * 0.12, h * 0.11);
  drawTrumpet(ctx, w * 0.55, h * 0.112, 1.65, -0.4, 'rgba(106,82,128,0.75)', 1);
  ctx.font = `400 ${Math.round(w * 0.016)}px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(94,75,84,0.6)';
  ctx.fillText('KUNMING', w * 0.502, h * 0.15);

  // a letter peering out, with handwriting
  ctx.fillStyle = '#f1eadf';
  roundedRectPath(ctx, w * 0.06, -h * 0.105, w * 0.53, h * 0.22, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(80,65,66,0.18)';
  ctx.stroke();
  ctx.fillStyle = 'rgba(73,58,65,0.56)';
  ctx.font = `italic ${Math.round(w * 0.025)}px Georgia, serif`;
  ctx.fillText('Dear April,', w * 0.1, -h * 0.047);
  ctx.fillText('please leave a little lilac light', w * 0.1, -h * 0.017);
  ctx.fillText('on the bench for me.', w * 0.1, h * 0.012);
  ctx.restore();

  // falling blossoms over the envelope
  for (let i = 0; i < 26; i++) {
    drawTrumpet(
      ctx,
      rng.range(w * 0.08, w * 0.86),
      rng.range(h * 0.4, h * 0.75),
      rng.range(0.6, 1.4),
      rng.range(0, Math.PI * 2),
      rng.chance(0.2) ? 'rgba(222,178,192,0.45)' : 'rgba(150,120,172,0.42)',
      0.75,
    );
  }

  ctx.fillStyle = 'rgba(60,53,69,0.72)';
  ctx.font = `400 ${Math.round(w * 0.024)}px "Microsoft YaHei", sans-serif`;
  ctx.fillText('写一封不必寄出的信，夹在花里。', w * 0.095, h * 0.79);
  ctx.strokeStyle = 'rgba(60,53,69,0.22)';
  ctx.beginPath();
  ctx.moveTo(w * 0.095, h * 0.815);
  ctx.lineTo(w * 0.55, h * 0.815);
  ctx.stroke();

  ctx.font = `400 ${Math.round(w * 0.022)}px Georgia, serif`;
  ctx.fillStyle = 'rgba(60,53,69,0.48)';
  ctx.fillText('JACARANDA POST OFFICE  ·  教场中路支局', w * 0.095, h * 0.848);

  // postage circle postmark
  ctx.save();
  ctx.translate(w * 0.67, h * 0.89);
  ctx.rotate(-0.18);
  ctx.strokeStyle = 'rgba(90,69,86,0.25)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.092, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.07, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.font = `400 ${Math.round(w * 0.019)}px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(90,69,86,0.4)';
  ctx.textAlign = 'center';
  ctx.fillText('26 APR', 0, 5);
  ctx.restore();
  ctx.textAlign = 'left';

  addVignette(ctx, w, h);
  return canvasTexture(c, renderer);
}

/* ------------------------------------------------------------------ */
/* Bus / shelter lithography                                          */
/* ------------------------------------------------------------------ */

function makeBusSideTexture(renderer) {
  const w = 1024;
  const h = 256;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(6051);
  ctx.clearRect(0, 0, w, h);

  // fine coach line
  ctx.strokeStyle = 'rgba(244,231,206,0.44)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(42, 202);
  ctx.lineTo(w - 150, 202);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(42, 216);
  ctx.lineTo(w - 150, 216);
  ctx.stroke();

  ctx.fillStyle = 'rgba(245,234,216,0.9)';
  ctx.font = `italic 400 67px Georgia, "Times New Roman", serif`;
  ctx.fillText('JACARANDA', 46, 104);
  ctx.font = `400 28px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(244,232,214,0.72)';
  ctx.letterSpacing = '7px';
  ctx.fillText('蓝花楹观光专线', 49, 151);
  ctx.letterSpacing = '0px';

  ctx.textAlign = 'right';
  ctx.font = `400 36px "Times New Roman", serif`;
  ctx.fillStyle = 'rgba(245,234,218,0.72)';
  ctx.fillText('K7', w - 52, 101);
  ctx.font = `400 17px Georgia, serif`;
  ctx.fillText('CITY  TOUR', w - 52, 126);
  ctx.textAlign = 'left';

  // modest route marks
  ctx.strokeStyle = 'rgba(245,234,218,0.34)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(w - 118, 195, 17, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - 118, 195, 7, 0, Math.PI * 2);
  ctx.stroke();
  for (let i = 0; i < 55; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rng.range(0.01, 0.045)})`;
    ctx.fillRect(rng.range(0, w), rng.range(0, h), rng.range(1, 15), 1);
  }
  return canvasTexture(c, renderer);
}

function makeDestinationTexture(renderer) {
  const c = makeCanvas(640, 144);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#20212b';
  ctx.fillRect(0, 0, 640, 144);
  const g = ctx.createLinearGradient(0, 0, 0, 144);
  g.addColorStop(0, 'rgba(255,255,255,0.07)');
  g.addColorStop(1, 'rgba(0,0,0,0.2)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 640, 144);
  ctx.strokeStyle = 'rgba(222,202,164,0.35)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 624, 128);
  ctx.fillStyle = '#f0d7a7';
  ctx.font = `400 60px "Microsoft YaHei", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('蓝 花 楹', 320, 77);
  ctx.font = `400 26px Georgia, serif`;
  ctx.fillStyle = 'rgba(240,219,185,0.7)';
  ctx.letterSpacing = '5px';
  ctx.fillText('JACARANDA  TOUR', 320, 116);
  return canvasTexture(c, renderer);
}

function makeShelterSignTexture(renderer) {
  const c = makeCanvas(1200, 320);
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#eee8dc';
  ctx.fillRect(0, 0, 1200, 320);
  ctx.strokeStyle = 'rgba(80,74,89,0.24)';
  ctx.lineWidth = 2;
  ctx.strokeRect(20, 20, 1160, 280);

  ctx.fillStyle = '#4a4453';
  ctx.font = `400 78px "Microsoft YaHei", sans-serif`;
  ctx.fillText('蓝花楹站', 68, 128);
  ctx.font = `400 30px Georgia, serif`;
  ctx.fillStyle = 'rgba(78,71,87,0.58)';
  ctx.letterSpacing = '6px';
  ctx.fillText('JACARANDA  STOP', 70, 178);

  ctx.strokeStyle = 'rgba(78,71,87,0.3)';
  ctx.beginPath();
  ctx.moveTo(700, 55);
  ctx.lineTo(700, 265);
  ctx.stroke();

  ctx.fillStyle = '#6d617b';
  ctx.font = `500 66px "Microsoft YaHei", sans-serif`;
  ctx.fillText('2', 760, 130);
  ctx.font = `400 24px "Microsoft YaHei", sans-serif`;
  ctx.fillStyle = 'rgba(78,71,87,0.64)';
  ctx.fillText('教场中路 ⇌ 翠湖', 815, 120);
  ctx.fillText('首班 06:30   ·   末班 22:00', 815, 164);
  ctx.fillStyle = 'rgba(154,126,176,0.3)';
  ctx.beginPath();
  ctx.arc(1050, 208, 35, 0, Math.PI * 2);
  ctx.fill();
  drawTrumpet(ctx, 1050, 210, 2.4, -0.5, 'rgba(99,78,121,0.62)');

  return canvasTexture(c, renderer);
}

/* ------------------------------------------------------------------ */
/* Magazines on the bench                                             */
/* ------------------------------------------------------------------ */

function makeMagazineTexture(renderer, index) {
  const c = makeCanvas(512, 640);
  const ctx = c.getContext('2d');
  const rng = createRNG(800 + index * 17);
  const palettes = [
    ['#d9d0c0', '#88719a', '#443d49'],
    ['#d7d5cb', '#78819a', '#3d414c'],
    ['#dbcfc3', '#a1867c', '#473d3c'],
  ];
  const [bg, accent, dark] = palettes[index % palettes.length];
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 640);

  const g = ctx.createLinearGradient(0, 0, 512, 640);
  g.addColorStop(0, 'rgba(255,255,255,0.16)');
  g.addColorStop(1, 'rgba(50,40,55,0.1)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 640);

  if (index === 0) {
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(370, 245, 140, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.font = `400 51px "SimSun", serif`;
    ctx.fillText('花', 62, 112);
    ctx.fillText('间', 62, 171);
    ctx.font = `400 17px Georgia, serif`;
    ctx.fillText('A QUIET ISSUE', 65, 208);
    for (let i = 0; i < 16; i++) {
      drawTrumpet(ctx, rng.range(190, 470), rng.range(180, 410), rng.range(0.9, 1.9), rng.range(0, 6.28), 'rgba(74,64,89,0.52)', 0.7);
    }
    ctx.fillStyle = dark;
    ctx.font = `400 28px "Microsoft YaHei", sans-serif`;
    ctx.fillText('等一朵花慢慢开', 65, 555);
    ctx.font = `400 13px Georgia, serif`;
    ctx.fillText('SPRING NOTEBOOK / VOL. 4', 66, 590);
  } else if (index === 1) {
    ctx.fillStyle = accent;
    ctx.fillRect(0, 302, 512, 3);
    ctx.fillStyle = dark;
    ctx.font = `400 44px Georgia, serif`;
    ctx.fillText('flâneur', 58, 124);
    ctx.font = `400 16px Georgia, serif`;
    ctx.fillText('NOTES ON A SLOW CITY', 61, 160);
    for (let i = 0; i < 9; i++) {
      const x = rng.range(40, 470);
      const y = rng.range(200, 500);
      ctx.strokeStyle = 'rgba(60,58,68,0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rng.range(20, 120), y + rng.range(-20, 20));
      ctx.stroke();
    }
    ctx.fillStyle = accent;
    roundedRectPath(ctx, 58, 390, 282, 94, 3);
    ctx.fill();
    ctx.fillStyle = bg;
    ctx.font = `400 22px Georgia, serif`;
    ctx.fillText('KUNMING, 15:24', 78, 447);
    ctx.fillStyle = dark;
    ctx.font = `400 26px "Microsoft YaHei", sans-serif`;
    ctx.fillText('城市散步手册', 60, 554);
  } else {
    ctx.fillStyle = dark;
    ctx.font = `400 48px "SimSun", serif`;
    ctx.fillText('一封', 58, 112);
    ctx.fillText('未寄出的信', 58, 173);
    ctx.strokeStyle = 'rgba(70,60,60,0.35)';
    ctx.lineWidth = 2;
    roundedRectPath(ctx, 116, 264, 290, 170, 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(116, 264);
    ctx.lineTo(261, 366);
    ctx.lineTo(406, 264);
    ctx.stroke();
    drawTrumpet(ctx, 360, 500, 3.8, -0.2, 'rgba(161,132,124,0.48)');
    ctx.fillStyle = accent;
    ctx.font = `400 14px Georgia, serif`;
    ctx.fillText('LETTERS / APRIL / 2026', 58, 580);
  }

  addPaperGrain(ctx, 512, 640, rng, 0.08);
  addVignette(ctx, 512, 640, '45,37,46', 0.18);
  return canvasTexture(c, renderer);
}

/* ------------------------------------------------------------------ */
/* A reusable piece of paper with a pale deckled edge                 */
/* ------------------------------------------------------------------ */

function makePaperTexture(renderer, base = '#eee6d6', seed = 1, size = 256) {
  const c = makeCanvas(size, size);
  const ctx = c.getContext('2d');
  const rng = createRNG(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  addPaperGrain(ctx, size, size, rng, 0.06);
  return canvasTexture(c, renderer, { wrap: true });
}

/* ------------------------------------------------------------------ */
/* Ticket & envelope print                                            */
/* ------------------------------------------------------------------ */

function makeTicketMainTexture(renderer) {
  const w = 1536;
  const h = 768;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(42670);
  ctx.fillStyle = '#efe6d5';
  ctx.fillRect(0, 0, w, h);

  // watercolour wash
  const wash = ctx.createRadialGradient(w * 0.76, h * 0.37, 10, w * 0.76, h * 0.37, w * 0.48);
  wash.addColorStop(0, 'rgba(171,144,190,0.2)');
  wash.addColorStop(0.55, 'rgba(194,170,194,0.08)');
  wash.addColorStop(1, 'rgba(194,170,194,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // inset keyline
  ctx.strokeStyle = 'rgba(74,60,71,0.4)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, w - 56, h - 56);
  ctx.strokeStyle = 'rgba(74,60,71,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(39, 39, w - 78, h - 78);

  // top meta line
  ctx.fillStyle = 'rgba(65,54,66,0.64)';
  ctx.font = '400 23px "Microsoft YaHei", sans-serif';
  ctx.letterSpacing = '4px';
  ctx.fillText('KUNMING · JACARANDA SEASON', 78, 91);
  ctx.textAlign = 'right';
  ctx.fillText('城市漫游凭证 / NO. 00426', w - 80, 91);
  ctx.textAlign = 'left';
  ctx.letterSpacing = '0px';

  ctx.strokeStyle = 'rgba(79,63,74,0.24)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(78, 116);
  ctx.lineTo(w - 80, 116);
  ctx.stroke();

  // title
  ctx.fillStyle = '#463a49';
  ctx.font = '400 89px "SimSun", "Songti SC", serif';
  ctx.fillText('蓝花楹 · 花间漫游票', 76, 224);
  ctx.font = 'italic 400 30px Georgia, serif';
  ctx.fillStyle = 'rgba(71,57,71,0.56)';
  ctx.fillText('a small ticket for doing nothing in particular', 82, 271);

  // tear-off line is printed across both canvases near the right edge.
  // Illustration on left/middle
  ctx.save();
  ctx.translate(84, 610);
  ctx.strokeStyle = 'rgba(71,56,58,0.56)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.bezierCurveTo(105, -98, 186, -46, 283, -166);
  ctx.bezierCurveTo(353, -253, 460, -188, 548, -242);
  ctx.stroke();
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 8; i++) {
    const x = 80 + i * 58;
    const y = 555 - i * 25 + rng.range(-8, 8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + 20, y - 45, x + 48, y - 66);
    ctx.stroke();
  }
  for (let i = 0; i < 38; i++) {
    drawTrumpet(
      ctx,
      110 + rng.range(0, 520),
      420 + rng.range(-90, 170),
      rng.range(0.75, 1.45),
      rng.range(0, Math.PI * 2),
      rng.chance(0.16) ? 'rgba(209,164,190,0.6)' : 'rgba(142,111,165,0.66)',
      0.82,
    );
  }
  ctx.restore();

  // details column, right side but before stub
  const cx = w * 0.63;
  ctx.fillStyle = 'rgba(67,54,65,0.82)';
  ctx.font = '400 24px "Microsoft YaHei", sans-serif';
  ctx.fillText('乘车区间 / ROUTE', cx, 372);
  ctx.font = '400 38px "Microsoft YaHei", sans-serif';
  ctx.fillText('教场中路  ⇌  翠湖', cx, 421);
  ctx.font = '400 24px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(67,54,65,0.82)';
  ctx.fillText('乘坐日期 / DATE', cx, 486);
  ctx.fillText('四月廿六 · 晴', cx, 529);
  ctx.fillText('乘车时间 / BOARDING', cx, 594);
  ctx.fillText('整个下午', cx, 637);

  ctx.strokeStyle = 'rgba(79,63,74,0.18)';
  ctx.beginPath();
  ctx.moveTo(cx, 457);
  ctx.lineTo(w - 135, 457);
  ctx.moveTo(cx, 563);
  ctx.lineTo(w - 135, 563);
  ctx.stroke();

  // little stamp / flower seal
  ctx.save();
  ctx.translate(w - 265, 668);
  ctx.rotate(-0.13);
  ctx.strokeStyle = 'rgba(129,82,112,0.36)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 60, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 49, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(129,82,112,0.38)';
  ctx.font = '400 17px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('蓝花楹花季', 0, -8);
  ctx.fillText('KUNMING', 0, 15);
  ctx.restore();
  ctx.textAlign = 'left';

  ctx.fillStyle = 'rgba(64,53,64,0.46)';
  ctx.font = '400 20px "Microsoft YaHei", sans-serif';
  ctx.fillText('凭此券，可在任意一棵蓝花楹下虚度一个下午。', 82, 700);

  addPaperGrain(ctx, w, h, rng, 0.065);
  addVignette(ctx, w, h, '67,49,57', 0.1);
  return canvasTexture(c, renderer);
}

function makeTicketStubTexture(renderer) {
  const w = 384;
  const h = 768;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(42811);
  ctx.fillStyle = '#eadfce';
  ctx.fillRect(0, 0, w, h);

  const wash = ctx.createLinearGradient(0, 0, w, h);
  wash.addColorStop(0, 'rgba(164,135,181,0.16)');
  wash.addColorStop(1, 'rgba(225,198,182,0.2)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  ctx.strokeStyle = 'rgba(74,60,71,0.36)';
  ctx.lineWidth = 2;
  ctx.strokeRect(19, 28, w - 38, h - 56);

  // perforation edge on the left
  ctx.fillStyle = 'rgba(88,68,76,0.2)';
  for (let y = 32; y < h - 30; y += 22) {
    ctx.beginPath();
    ctx.arc(7, y, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(87,68,76,0.28)';
  ctx.setLineDash([7, 9]);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(26, 45);
  ctx.lineTo(26, h - 45);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.save();
  ctx.translate(w * 0.55, 242);
  ctx.rotate(-0.09);
  ctx.fillStyle = 'rgba(63,51,64,0.8)';
  ctx.font = '400 44px "SimSun", serif';
  ctx.textAlign = 'center';
  ctx.fillText('副 券', 0, 0);
  ctx.font = '400 17px Georgia, serif';
  ctx.fillStyle = 'rgba(63,51,64,0.5)';
  ctx.fillText('ADMIT  ONE', 0, 33);
  ctx.restore();

  drawTrumpet(ctx, w * 0.52, 380, 3.6, -0.6, 'rgba(133,103,156,0.58)', 0.8);
  drawLeaf(ctx, w * 0.76, 424, 90, 20, 2.2, 'rgba(91,111,88,0.25)', 0.8);

  ctx.strokeStyle = 'rgba(80,62,73,0.26)';
  ctx.beginPath();
  ctx.moveTo(53, 478);
  ctx.lineTo(w - 53, 478);
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(63,51,64,0.7)';
  ctx.font = '400 21px "Microsoft YaHei", sans-serif';
  ctx.fillText('NO. 00426', w / 2, 520);
  ctx.font = '400 18px Georgia, serif';
  ctx.fillText('KUNMING  ·  APRIL', w / 2, 548);

  ctx.save();
  ctx.translate(w / 2, 620);
  ctx.rotate(Math.PI / 2);
  ctx.font = '400 15px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(63,51,64,0.4)';
  ctx.fillText('撕下 · 留住春天', 0, 0);
  ctx.restore();
  ctx.textAlign = 'left';

  addPaperGrain(ctx, w, h, rng, 0.06);
  return canvasTexture(c, renderer);
}

function makeEnvelopeTexture(renderer) {
  const w = 1200;
  const h = 760;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(7744);
  ctx.fillStyle = '#e9dfcf';
  ctx.fillRect(0, 0, w, h);

  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,250,238,0.3)');
  g.addColorStop(0.65, 'rgba(212,196,180,0.05)');
  g.addColorStop(1, 'rgba(170,146,148,0.15)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // subtle envelope seams
  ctx.strokeStyle = 'rgba(101,83,78,0.16)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(w * 0.5, h * 0.51);
  ctx.lineTo(w, h);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(w * 0.5, h * 0.48);
  ctx.lineTo(w, 0);
  ctx.stroke();

  // stamp
  ctx.fillStyle = '#d9c8d2';
  ctx.fillRect(w - 280, 68, 163, 202);
  ctx.strokeStyle = 'rgba(98,74,90,0.3)';
  ctx.strokeRect(w - 280, 68, 163, 202);
  ctx.strokeStyle = 'rgba(98,74,90,0.14)';
  ctx.strokeRect(w - 271, 77, 145, 184);
  drawTrumpet(ctx, w - 199, 214, 3.4, -0.2, 'rgba(101,76,122,0.58)');
  ctx.fillStyle = 'rgba(85,66,80,0.5)';
  ctx.font = '400 18px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('蓝花楹 · 昆明', w - 199, 104);
  ctx.textAlign = 'left';

  // address lines
  ctx.strokeStyle = 'rgba(82,65,67,0.22)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(130, 470 + i * 65);
    ctx.lineTo(790 - i * 50, 470 + i * 65);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(155, 460);
  ctx.rotate(-0.04);
  ctx.fillStyle = 'rgba(75,60,64,0.68)';
  ctx.font = '400 33px "SimSun", serif';
  ctx.fillText('给 爱花的人  收', 0, 0);
  ctx.font = 'italic 400 22px Georgia, serif';
  ctx.fillStyle = 'rgba(75,60,64,0.42)';
  ctx.fillText('care of the afternoon', 0, 58);
  ctx.restore();

  // sender
  ctx.fillStyle = 'rgba(75,60,64,0.4)';
  ctx.font = '400 18px Georgia, serif';
  ctx.fillText('FROM  JACARANDA POST OFFICE  /  教场中路支局', 132, h - 90);
  addPaperGrain(ctx, w, h, rng, 0.05);
  return canvasTexture(c, renderer);
}

function makeNewsprintTexture(renderer) {
  const w = 512;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(606);
  ctx.fillStyle = '#efe7d9';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 100; i++) {
    ctx.fillStyle = `rgba(55,48,55,${rng.range(0.02, 0.08)})`;
    ctx.fillRect(rng.range(20, 50), rng.range(20, h - 20), rng.range(80, 420), 1);
  }
  addPaperGrain(ctx, w, h, rng, 0.08);
  return canvasTexture(c, renderer, { wrap: true });
}

/* ------------------------------------------------------------------ */
/* assembly                                                           */
/* ------------------------------------------------------------------ */

export function createTextures(renderer) {
  const tex = {
    wood: makeWoodTexture(renderer),
    sidewalk: makeSidewalkTexture(renderer),
    asphalt: makeAsphaltTexture(renderer),
    stone: makeStoneTexture(renderer),
    bark: makeBarkTexture(renderer),
    dapple: makeDappleTexture(renderer),
    poster: [makePosterOne(renderer), makePosterTwo(renderer), makePosterThree(renderer)],
    busSide: makeBusSideTexture(renderer),
    destination: makeDestinationTexture(renderer),
    shelterSign: makeShelterSignTexture(renderer),
    magazine: [0, 1, 2].map((i) => makeMagazineTexture(renderer, i)),
    paper: makePaperTexture(renderer, '#eee6d6', 21),
    envelope: makeEnvelopeTexture(renderer),
    ticket: makeTicketMainTexture(renderer),
    stub: makeTicketStubTexture(renderer),
    newsprint: makeNewsprintTexture(renderer),
  };
  return tex;
}
