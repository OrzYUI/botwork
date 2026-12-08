import * as THREE from 'three';
import { Reflector } from '../vendor/addons/Reflector.js';

/* ============================================================
   星町三丁目 · 雨夜便利店
   A hand-built, cel-shaded miniature diorama.
   ============================================================ */

const canvas = document.getElementById('stage');
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  powerPreference: 'high-performance'
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.02;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0a1222, 0.0095);

const camera = new THREE.PerspectiveCamera(34, window.innerWidth / window.innerHeight, 0.1, 90);

/* ============================================================
   Procedural texture helpers
   ============================================================ */

const JP = '"Yu Gothic UI", "Yu Gothic", Meiryo, "Noto Sans JP", sans-serif';
const EN = '"Arial Black", "Segoe UI", Arial, sans-serif';
const ANISO = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvasTexture(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = ANISO;
  t.needsUpdate = true;
  return t;
}

function rr(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function starPath(ctx, cx, cy, outer, inner, points = 5) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const rad = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function noise(ctx, w, h, amount, rand, colors) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  ctx.putImageData(img, 0, 0);
  if (colors) {
    for (let i = 0; i < 320; i++) {
      ctx.globalAlpha = 0.05 + rand() * 0.12;
      ctx.fillStyle = colors[Math.floor(rand() * colors.length)];
      const s = 1 + rand() * 4;
      ctx.fillRect(rand() * w, rand() * h, s, s);
    }
    ctx.globalAlpha = 1;
  }
}

/* Asphalt ---------------------------------------------------- */
const asphaltTex = canvasTexture(1024, 1024, (ctx, w, h) => {
  const rand = mulberry32(1452);
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#303a51');
  g.addColorStop(0.52, '#273146');
  g.addColorStop(1, '#20293c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  noise(ctx, w, h, 23, rand, ['#53617b', '#35435b', '#5a5e6b']);
  // faint long wear marks
  for (let i = 0; i < 26; i++) {
    ctx.globalAlpha = 0.035 + rand() * 0.05;
    ctx.strokeStyle = rand() > 0.5 ? '#8893ad' : '#070b13';
    ctx.lineWidth = 1 + rand() * 5;
    ctx.beginPath();
    const y = rand() * h;
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(w * 0.3, y + rand() * 30 - 15, w * 0.65, y + rand() * 30 - 15, w, y + rand() * 20 - 10);
    ctx.stroke();
  }
  // patched asphalt seams
  ctx.globalAlpha = 0.18;
  ctx.strokeStyle = '#0b0f18';
  ctx.lineWidth = 3;
  for (let i = 0; i < 5; i++) {
    const x = rand() * w;
    const y = rand() * h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + rand() * 150 - 75, y + rand() * 150 - 75);
    ctx.lineTo(x + rand() * 250 - 125, y + rand() * 200 - 100);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}, { repeat: [3.6, 3.6] });

/* Sidewalk paving ------------------------------------------- */
const pavingTex = canvasTexture(768, 768, (ctx, w, h) => {
  const rand = mulberry32(8123);
  ctx.fillStyle = '#7e8795';
  ctx.fillRect(0, 0, w, h);
  const tw = 128;
  const th = 96;
  for (let y = 0; y < h + th; y += th) {
    for (let x = -tw; x < w + tw; x += tw) {
      const off = (Math.floor(y / th) % 2) * (tw / 2);
      const shade = 118 + Math.floor(rand() * 24);
      ctx.fillStyle = `rgb(${shade},${shade + 5},${shade + 13})`;
      ctx.fillRect(x + off + 3, y + 3, tw - 6, th - 6);
      ctx.globalAlpha = 0.08;
      ctx.fillStyle = '#dbe5ef';
      ctx.fillRect(x + off + 7, y + 6, tw - 14, 2);
      ctx.globalAlpha = 1;
    }
  }
  ctx.strokeStyle = 'rgba(34,41,55,.55)';
  ctx.lineWidth = 3;
  for (let y = 0; y <= h; y += th) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(w, y);
    ctx.stroke();
  }
  noise(ctx, w, h, 15, rand, ['#9fa8b4', '#5c6573']);
  // damp stains
  for (let i = 0; i < 30; i++) {
    ctx.globalAlpha = 0.035 + rand() * 0.05;
    ctx.fillStyle = '#141b28';
    ctx.beginPath();
    ctx.ellipse(rand() * w, rand() * h, 20 + rand() * 55, 10 + rand() * 35, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}, { repeat: [1, 1] });

/* Roof membrane --------------------------------------------- */
const roofTex = canvasTexture(512, 512, (ctx, w, h) => {
  const rand = mulberry32(3317);
  ctx.fillStyle = '#62686b';
  ctx.fillRect(0, 0, w, h);
  noise(ctx, w, h, 28, rand, ['#8a8e8e', '#454b50', '#9a978c']);
  // tar seams and patched panels
  ctx.strokeStyle = 'rgba(31,36,39,.55)';
  ctx.lineWidth = 4;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, i * h / 4);
    ctx.lineTo(w, i * h / 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i * w / 4, 0);
    ctx.lineTo(i * w / 4, h);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    ctx.globalAlpha = 0.10 + rand() * 0.1;
    ctx.fillStyle = rand() > 0.5 ? '#bec1ba' : '#242a2d';
    ctx.fillRect(rand() * w, rand() * h, 30 + rand() * 100, 5 + rand() * 24);
  }
  ctx.globalAlpha = 1;
  // puddle stain and a drain
  const puddle = ctx.createRadialGradient(380, 120, 5, 380, 120, 110);
  puddle.addColorStop(0, 'rgba(40,59,70,.55)');
  puddle.addColorStop(1, 'rgba(40,59,70,0)');
  ctx.fillStyle = puddle;
  ctx.fillRect(240, 0, 280, 250);
}, { repeat: [1.6, 1.6] });

/* Tactile paving -------------------------------------------- */
const tactileTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#c6a43a';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,237,153,.55)';
  ctx.fillRect(0, 0, w, 8);
  for (let y = 30; y < h; y += 58) {
    for (let x = 30; x < w; x += 58) {
      ctx.fillStyle = '#a98724';
      ctx.beginPath();
      ctx.arc(x, y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e1bd4b';
      ctx.beginPath();
      ctx.arc(x - 2, y - 3, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}, { repeat: [1, 1] });

/* Brick / alley wall ---------------------------------------- */
const brickTex = canvasTexture(512, 512, (ctx, w, h) => {
  const rand = mulberry32(991);
  ctx.fillStyle = '#263040';
  ctx.fillRect(0, 0, w, h);
  const bw = 64;
  const bh = 28;
  for (let y = 0; y < h; y += bh) {
    for (let x = -bw; x < w + bw; x += bw) {
      const off = (Math.floor(y / bh) % 2) * (bw / 2);
      const c = 40 + Math.floor(rand() * 15);
      ctx.fillStyle = `rgb(${c},${c + 8},${c + 18})`;
      ctx.fillRect(x + off + 2, y + 2, bw - 4, bh - 4);
      ctx.globalAlpha = 0.1;
      ctx.fillStyle = '#aebbd0';
      ctx.fillRect(x + off + 5, y + 4, bw - 10, 2);
      ctx.globalAlpha = 1;
    }
  }
  noise(ctx, w, h, 13, rand, ['#536075', '#11151e']);
}, { repeat: [2.2, 2.2] });

/* Store logo sign ------------------------------------------- */
function paintBrand(ctx, w, h, { compact = false } = {}) {
  const bg = ctx.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#fbf7ec');
  bg.addColorStop(0.6, '#f2ecde');
  bg.addColorStop(1, '#e9e1d0');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, w, h * 0.3);
  ctx.globalAlpha = 1;

  const starX = h * 0.46;
  const starY = h * 0.45;
  ctx.fillStyle = '#123f47';
  ctx.beginPath();
  ctx.arc(starX, starY, h * 0.29, 0, Math.PI * 2);
  ctx.fill();
  starPath(ctx, starX, starY - h * 0.01, h * 0.19, h * 0.08);
  ctx.fillStyle = '#f6ca62';
  ctx.fill();

  ctx.fillStyle = '#123f47';
  ctx.font = `900 ${compact ? h * 0.3 : h * 0.37}px ${EN}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('HOSHI MART', h * 0.82, h * 0.4);

  ctx.fillStyle = '#376b6e';
  ctx.font = `600 ${h * 0.14}px ${JP}`;
  ctx.fillText('ほしマート', h * 0.83, h * 0.68);

  if (!compact) {
    ctx.fillStyle = '#e4574f';
    rr(ctx, w - h * 0.72, h * 0.23, h * 0.52, h * 0.31, h * 0.06);
    ctx.fill();
    ctx.fillStyle = '#fff7e8';
    ctx.font = `900 ${h * 0.16}px ${EN}`;
    ctx.textAlign = 'center';
    ctx.fillText('24H', w - h * 0.46, h * 0.39);
    ctx.font = `600 ${h * 0.065}px ${JP}`;
    ctx.fillText('OPEN', w - h * 0.46, h * 0.475);
    ctx.textAlign = 'left';
  }

  // bottom tri-colour stripe
  const sh = h * 0.065;
  ctx.fillStyle = '#2a6971';
  ctx.fillRect(0, h - sh, w, sh);
  ctx.fillStyle = '#e4574f';
  ctx.fillRect(0, h - sh, w * 0.33, sh);
  ctx.fillStyle = '#f2c14e';
  ctx.fillRect(w * 0.33, h - sh, w * 0.08, sh);

  // subtle grime and glass reflection
  ctx.globalAlpha = 0.055;
  ctx.fillStyle = '#20303a';
  for (let i = 0; i < 22; i++) {
    ctx.fillRect((i * 137) % w, h * (0.12 + ((i * 53) % 80) / 100), 40, 2);
  }
  ctx.globalAlpha = 1;
}

const mainSignTex = canvasTexture(1536, 288, (ctx, w, h) => paintBrand(ctx, w, h));
const diagonalSignTex = canvasTexture(640, 320, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#fbf6e9');
  g.addColorStop(1, '#eae2d2');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#153f47';
  ctx.beginPath();
  ctx.arc(110, h / 2, 88, 0, Math.PI * 2);
  ctx.fill();
  starPath(ctx, 110, h / 2 - 3, 58, 25);
  ctx.fillStyle = '#f4c95d';
  ctx.fill();
  ctx.fillStyle = '#153f47';
  ctx.font = `900 92px ${EN}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('24H', 232, h * 0.44);
  ctx.fillStyle = '#c95348';
  ctx.font = `700 40px ${JP}`;
  ctx.fillText('OPEN', 238, h * 0.68);
  ctx.fillStyle = '#153f47';
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = '#d65a4c';
  ctx.fillRect(0, h - 18, 168, 18);
  ctx.fillStyle = '#f3c652';
  ctx.fillRect(168, h - 18, 44, 18);
});

/* Projecting vertical sign ---------------------------------- */
const verticalSignTex = canvasTexture(256, 1024, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#174b54');
  g.addColorStop(0.5, '#0f343d');
  g.addColorStop(1, '#0b2730');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(244,235,213,.75)';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);

  starPath(ctx, w / 2, 100, 54, 23);
  ctx.fillStyle = '#f2c14e';
  ctx.fill();

  const chars = ['ほ', 'し', 'マ', 'ー', 'ト'];
  ctx.fillStyle = '#faf4e6';
  ctx.font = `700 148px ${JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  chars.forEach((c, i) => ctx.fillText(c, w / 2, 250 + i * 145));

  ctx.fillStyle = '#e4574f';
  rr(ctx, 34, 880, w - 68, 82, 10);
  ctx.fill();
  ctx.fillStyle = '#fff8eb';
  ctx.font = `900 46px ${EN}`;
  ctx.fillText('24H', w / 2, 924);

  ctx.globalAlpha = 0.12;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(28, 20, 18, h - 40);
  ctx.globalAlpha = 1;
});

/* Vending machine ------------------------------------------- */
const vendingTex = canvasTexture(512, 1024, (ctx, w, h) => {
  const rand = mulberry32(440);
  ctx.fillStyle = '#e8eeee';
  ctx.fillRect(0, 0, w, h);

  const g = ctx.createLinearGradient(0, 0, 0, 185);
  g.addColorStop(0, '#174c55');
  g.addColorStop(1, '#0c3039');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, 185);
  starPath(ctx, 62, 92, 37, 16);
  ctx.fillStyle = '#f2c14e';
  ctx.fill();
  ctx.fillStyle = '#f7f0df';
  ctx.font = `900 50px ${EN}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('DRINK', 120, 88);
  ctx.fillStyle = '#6fa9ad';
  ctx.font = `600 20px ${JP}`;
  ctx.fillText('つめたい ・ あったかい', 120, 138);
  ctx.fillStyle = '#e4574f';
  ctx.fillRect(0, 177, w, 8);

  // display window
  ctx.fillStyle = '#c8e4e5';
  rr(ctx, 24, 210, w - 48, 484, 10);
  ctx.fill();
  const glass = ctx.createLinearGradient(0, 210, 0, 694);
  glass.addColorStop(0, 'rgba(255,255,255,.76)');
  glass.addColorStop(1, 'rgba(183,225,227,.42)');
  ctx.fillStyle = glass;
  ctx.fillRect(24, 210, w - 48, 484);

  const palettes = [
    ['#d94b43', '#f7c95c', '#4a8ab4'],
    ['#e7e2ce', '#e95a55', '#213d58'],
    ['#4a9d79', '#f1e4c3', '#e89d3f'],
    ['#335c86', '#e9dfc7', '#dc5b4b'],
    ['#efcf58', '#355f6d', '#df6653']
  ];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 46 + col * 110;
      const y = 236 + row * 87;
      ctx.fillStyle = 'rgba(25,54,65,.18)';
      ctx.fillRect(x - 4, y + 52, 86, 7);
      const pal = palettes[(row + col) % palettes.length];
      ctx.fillStyle = pal[0];
      rr(ctx, x, y, 76, 58, 12);
      ctx.fill();
      ctx.fillStyle = pal[1];
      ctx.fillRect(x + 8, y + 22, 60, 16);
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      rr(ctx, x + 8, y + 5, 8, 38, 4);
      ctx.fill();
      ctx.fillStyle = pal[2];
      ctx.beginPath();
      ctx.arc(x + 38, y + 10, 8, 0, Math.PI * 2);
      ctx.fill();
      // price tag
      ctx.fillStyle = row < 3 ? '#2e6d9c' : '#b93d37';
      ctx.fillRect(x + 2, y + 54, 72, 11);
      ctx.fillStyle = '#fff';
      ctx.font = `700 9px ${EN}`;
      ctx.fillText(row < 3 ? 'COLD' : 'HOT', x + 7, y + 63);
    }
  }

  // buttons
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      const x = 164 + col * 82;
      const y = 250 + row * 87;
      ctx.fillStyle = '#d8dcd8';
      rr(ctx, x, y, 30, 25, 5);
      ctx.fill();
      ctx.fillStyle = row < 3 ? '#4c9ac2' : '#d85b4d';
      rr(ctx, x + 4, y + 4, 22, 17, 4);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = `700 12px ${EN}`;
      ctx.textAlign = 'center';
      ctx.fillText('•', x + 15, y + 18);
      ctx.textAlign = 'left';
    }
  }

  // lower control panel
  ctx.fillStyle = '#cfd6d5';
  ctx.fillRect(0, 730, w, 294);
  ctx.fillStyle = '#1e3f4c';
  rr(ctx, 34, 755, 226, 92, 12);
  ctx.fill();
  ctx.fillStyle = '#8fd5d8';
  ctx.font = `900 34px ${EN}`;
  ctx.fillText('¥ 130', 56, 806);
  ctx.fillStyle = '#f6d76d';
  ctx.font = `600 13px ${JP}`;
  ctx.fillText('つめた〜い', 58, 831);

  ctx.fillStyle = '#17333d';
  rr(ctx, 306, 758, 160, 112, 10);
  ctx.fill();
  ctx.fillStyle = '#9bb2b6';
  ctx.fillRect(327, 780, 30, 7);
  ctx.fillStyle = '#e4574f';
  ctx.beginPath();
  ctx.arc(374, 815, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f6e8d0';
  ctx.font = `700 10px ${JP}`;
  ctx.fillText('硬貨', 336, 850);
  ctx.textAlign = 'right';
  ctx.fillText('つり切れ', 443, 850);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#142a34';
  rr(ctx, 34, 882, 444, 76, 12);
  ctx.fill();
  ctx.fillStyle = '#071016';
  rr(ctx, 58, 901, 396, 35, 8);
  ctx.fill();
  ctx.fillStyle = '#8a9ca3';
  ctx.fillRect(112, 912, 288, 4);

  // bottom vent lines
  ctx.strokeStyle = '#9aa8aa';
  ctx.lineWidth = 3;
  for (let i = 0; i < 9; i++) {
    ctx.beginPath();
    ctx.moveTo(40 + i * 12, 974);
    ctx.lineTo(40 + i * 12, 1000);
    ctx.stroke();
  }
});

/* Poster maker ---------------------------------------------- */
function posterTexture({ title, sub, bg, ink, accent, icon = 'pot', foot = 'HOSHI MART' }) {
  return canvasTexture(360, 512, (ctx, w, h) => {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = ink;
    ctx.lineWidth = 10;
    ctx.strokeRect(12, 12, w - 24, h - 24);

    ctx.fillStyle = accent;
    ctx.fillRect(12, 12, w - 24, 84);
    ctx.fillStyle = '#fff9ec';
    ctx.font = `700 28px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText(sub, w / 2, 64);

    ctx.fillStyle = ink;
    ctx.font = `900 52px ${JP}`;
    ctx.fillText(title, w / 2, 168);

    // simple appetising illustration
    if (icon === 'pot') {
      ctx.fillStyle = '#c7673f';
      rr(ctx, 84, 252, 192, 92, 24);
      ctx.fill();
      ctx.fillStyle = '#f4d9ad';
      rr(ctx, 68, 238, 224, 30, 14);
      ctx.fill();
      ctx.strokeStyle = '#7d422e';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(110, 350, 34, 0, Math.PI);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(250, 350, 34, 0, Math.PI);
      ctx.stroke();
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = 'rgba(84,72,65,.55)';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(140 + i * 40, 222);
        ctx.bezierCurveTo(120 + i * 40, 196, 170 + i * 40, 176, 148 + i * 40, 144);
        ctx.stroke();
      }
    } else if (icon === 'cake') {
      ctx.fillStyle = '#f6d6c4';
      rr(ctx, 92, 248, 176, 110, 20);
      ctx.fill();
      ctx.fillStyle = '#fff6e8';
      rr(ctx, 92, 248, 176, 42, 20);
      ctx.fill();
      ctx.fillStyle = '#d9554d';
      ctx.beginPath();
      ctx.arc(180, 242, 20, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#88a96b';
      ctx.beginPath();
      ctx.ellipse(200, 223, 16, 7, -0.6, 0, Math.PI * 2);
      ctx.fill();
    } else if (icon === 'atm') {
      ctx.fillStyle = ink;
      rr(ctx, 88, 252, 184, 140, 18);
      ctx.fill();
      ctx.fillStyle = '#bfe7e2';
      rr(ctx, 108, 274, 144, 60, 8);
      ctx.fill();
      ctx.fillStyle = '#e4574f';
      ctx.fillRect(112, 352, 136, 20);
    } else {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.arc(w / 2, 306, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = ink;
      starPath(ctx, w / 2, 306, 40, 18);
      ctx.fill();
    }

    ctx.fillStyle = ink;
    ctx.font = `700 26px ${JP}`;
    ctx.fillText(sub === '新発売' ? 'あたたかい幸せ、できました。' : '星町三丁目店', w / 2, 426);
    ctx.fillStyle = accent;
    ctx.font = `900 18px ${EN}`;
    ctx.fillText(foot, w / 2, 468);
    ctx.textAlign = 'left';

    // paper grain
    ctx.globalAlpha = 0.06;
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = i % 2 ? '#000' : '#fff';
      ctx.fillRect((i * 71) % w, (i * 131) % h, 2, 2);
    }
    ctx.globalAlpha = 1;
  });
}

const posterOden = posterTexture({
  title: 'おでん', sub: 'はじめました', bg: '#f4e8ce', ink: '#243f46', accent: '#d35d47', icon: 'pot'
});
const posterSweet = posterTexture({
  title: '新発売', sub: 'ホットスイーツ', bg: '#f5d8cb', ink: '#57362f', accent: '#b94f45', icon: 'cake'
});
const posterAtm = posterTexture({
  title: 'ATM', sub: '24時間', bg: '#dce9e7', ink: '#1f4d56', accent: '#3b8d92', icon: 'atm'
});

const doorStickerTex = canvasTexture(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(250,244,227,.94)';
  rr(ctx, 52, 54, 408, 404, 20);
  ctx.fill();
  ctx.strokeStyle = '#d55348';
  ctx.lineWidth = 12;
  ctx.stroke();
  ctx.fillStyle = '#214a51';
  ctx.textAlign = 'center';
  ctx.font = `700 48px ${JP}`;
  ctx.fillText('24時間', w / 2, 166);
  ctx.font = `900 70px ${EN}`;
  ctx.fillText('OPEN', w / 2, 244);
  ctx.fillStyle = '#d55348';
  starPath(ctx, w / 2, 334, 54, 24);
  ctx.fill();
  ctx.fillStyle = '#214a51';
  ctx.font = `600 24px ${JP}`;
  ctx.fillText('星町三丁目店', w / 2, 420);
  ctx.textAlign = 'left';
});

const automaticDoorTex = canvasTexture(512, 160, (ctx, w, h) => {
  ctx.fillStyle = '#113943';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#f1e8d6';
  ctx.lineWidth = 5;
  ctx.strokeRect(5, 5, w - 10, h - 10);
  ctx.fillStyle = '#f3eddd';
  ctx.font = `700 54px ${JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('自動ドア', w / 2, h / 2 + 2);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
});

/* Bulletin board -------------------------------------------- */
const bulletinTex = canvasTexture(640, 460, (ctx, w, h) => {
  const rand = mulberry32(772);
  ctx.fillStyle = '#9a7047';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 120; i++) {
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = '#5f4127';
    ctx.fillRect(rand() * w, rand() * h, 2 + rand() * 8, 2 + rand() * 4);
  }
  ctx.globalAlpha = 1;
  const posters = [
    { x: 36, y: 40, w: 150, h: 190, bg: '#e8d7b3', ink: '#324e51', t: '夏祭り', s: '8.24 SAT' },
    { x: 208, y: 28, w: 128, h: 160, bg: '#d8e4dd', ink: '#406b64', t: '防災', s: '避難所' },
    { x: 358, y: 54, w: 180, h: 144, bg: '#edd4c4', ink: '#744238', t: '譲ります', s: '小型冷蔵庫' },
    { x: 82, y: 252, w: 164, h: 150, bg: '#dde4eb', ink: '#33465f', t: '求人', s: '深夜スタッフ' },
    { x: 286, y: 238, w: 198, h: 174, bg: '#e9d9a7', ink: '#544a27', t: '星町新聞', s: '街の小さな話題' }
  ];
  posters.forEach((p, idx) => {
    ctx.save();
    ctx.translate(p.x + p.w / 2, p.y + p.h / 2);
    ctx.rotate((idx % 2 ? -1 : 1) * 0.025);
    ctx.fillStyle = 'rgba(24,26,30,.25)';
    ctx.fillRect(-p.w / 2 + 4, -p.h / 2 + 6, p.w, p.h);
    ctx.fillStyle = p.bg;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.fillStyle = p.ink;
    ctx.font = `700 ${Math.max(17, p.w * 0.12)}px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText(p.t, 0, -p.h * 0.06);
    ctx.font = `600 ${Math.max(11, p.w * 0.07)}px ${JP}`;
    ctx.fillText(p.s, 0, p.h * 0.15);
    ctx.fillStyle = 'rgba(40,50,58,.35)';
    for (let l = 0; l < 4; l++) {
      ctx.fillRect(-p.w * 0.36, p.h * 0.25 + l * 10, p.w * 0.72, 2);
    }
    ctx.fillStyle = '#c7594f';
    ctx.beginPath();
    ctx.arc(0, -p.h / 2 + 9, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
  ctx.fillStyle = 'rgba(249,240,217,.5)';
  ctx.font = `600 15px ${JP}`;
  ctx.textAlign = 'center';
  ctx.fillText('星町三丁目自治会', w / 2, h - 18);
  ctx.textAlign = 'left';
});

/* Street name signs ---------------------------------------- */
const streetSignTex = canvasTexture(640, 168, (ctx, w, h) => {
  ctx.fillStyle = '#234b7b';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#dce9ee';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = '#f4f7f4';
  ctx.font = `700 64px ${JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('星町三丁目', w / 2, 72);
  ctx.font = `600 22px ${EN}`;
  ctx.fillText('HOSHICHO 3-CHOME', w / 2, 130);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
});

const oneWayTex = canvasTexture(512, 192, (ctx, w, h) => {
  ctx.fillStyle = '#234b7b';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#eef3ed';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, w - 16, h - 16);
  ctx.fillStyle = '#eef3ed';
  ctx.beginPath();
  ctx.moveTo(372, 38);
  ctx.lineTo(462, 96);
  ctx.lineTo(372, 154);
  ctx.lineTo(372, 118);
  ctx.lineTo(112, 118);
  ctx.lineTo(112, 74);
  ctx.lineTo(372, 74);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#eef3ed';
  ctx.font = `700 40px ${JP}`;
  ctx.fillText('一方通行', 108, 167);
});

const matTex = canvasTexture(512, 300, (ctx, w, h) => {
  ctx.fillStyle = '#6a3031';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#c89a68';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, w - 28, h - 28);
  ctx.fillStyle = '#e9d1a5';
  starPath(ctx, w / 2, 112, 46, 20);
  ctx.fill();
  ctx.fillStyle = '#f1dfbd';
  ctx.font = `700 35px ${EN}`;
  ctx.textAlign = 'center';
  ctx.fillText('WELCOME', w / 2, 198);
  ctx.font = `600 22px ${JP}`;
  ctx.fillText('ほしマート', w / 2, 245);
  ctx.textAlign = 'left';
  // bristles
  ctx.globalAlpha = 0.18;
  for (let i = 0; i < 220; i++) {
    ctx.fillStyle = i % 2 ? '#301818' : '#d6b287';
    ctx.fillRect((i * 43) % w, (i * 71) % h, 2, 4);
  }
  ctx.globalAlpha = 1;
});

const parkingTex = canvasTexture(256, 360, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(224,232,235,.85)';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(72, 8);
  ctx.lineTo(72, 352);
  ctx.moveTo(184, 8);
  ctx.lineTo(184, 232);
  ctx.stroke();
  ctx.fillStyle = 'rgba(226,235,238,.9)';
  ctx.font = `900 150px ${EN}`;
  ctx.textAlign = 'center';
  ctx.fillText('P', 128, 205);
  ctx.fillStyle = 'rgba(226,235,238,.75)';
  ctx.font = `700 42px ${JP}`;
  ctx.fillText('駐車場', 128, 300);
  ctx.textAlign = 'left';
});

const stopTex = canvasTexture(512, 210, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(231,236,238,.92)';
  ctx.font = `900 150px ${JP}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('止まれ', w / 2, h / 2 + 6);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
});

const windowTex = canvasTexture(512, 512, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#f9d79a');
  g.addColorStop(0.50, '#f0b874');
  g.addColorStop(1, '#b56f4d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // curtain
  ctx.fillStyle = 'rgba(88,66,73,.75)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(210, 0);
  ctx.bezierCurveTo(170, 150, 188, 330, 144, 512);
  ctx.lineTo(0, 512);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(71,54,61,.7)';
  ctx.beginPath();
  ctx.moveTo(512, 0);
  ctx.lineTo(470, 0);
  ctx.bezierCurveTo(500, 180, 430, 350, 472, 512);
  ctx.lineTo(512, 512);
  ctx.closePath();
  ctx.fill();
  // plant silhouette
  ctx.fillStyle = 'rgba(48,58,53,.62)';
  ctx.beginPath();
  ctx.ellipse(284, 360, 38, 74, -0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(45,50,47,.7)';
  ctx.fillRect(250, 400, 70, 54);
  // rain on glass
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = '#fff6dc';
  for (let i = 0; i < 20; i++) {
    ctx.lineWidth = 1 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(30 + i * 24, 20 + (i * 67) % 120);
    ctx.lineTo(30 + i * 24 + 12, 150 + (i * 39) % 280);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
});

const coolerTex = canvasTexture(768, 512, (ctx, w, h) => {
  ctx.fillStyle = '#163d48';
  ctx.fillRect(0, 0, w, h);
  const cols = 4;
  for (let c = 0; c < cols; c++) {
    const x = 28 + c * 184;
    ctx.fillStyle = '#0b2832';
    ctx.fillRect(x, 30, 158, 452);
    const g = ctx.createLinearGradient(0, 30, 0, 482);
    g.addColorStop(0, 'rgba(128,217,224,.34)');
    g.addColorStop(1, 'rgba(91,172,186,.08)');
    ctx.fillStyle = g;
    ctx.fillRect(x + 8, 38, 142, 436);
    for (let row = 0; row < 5; row++) {
      ctx.fillStyle = 'rgba(214,245,242,.55)';
      ctx.fillRect(x + 14, 74 + row * 78, 130, 3);
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = ['#e2e0cb', '#c9564b', '#6da5b4', '#e1bd58', '#91b48b'][(row + i) % 5];
        rr(ctx, x + 20 + i * 21, 35 + row * 78, 13, 37, 4);
        ctx.fill();
      }
    }
    ctx.strokeStyle = '#89c4c9';
    ctx.lineWidth = 3;
    ctx.strokeRect(x + 8, 38, 142, 436);
    ctx.fillStyle = '#d7f3f1';
    ctx.font = `600 15px ${JP}`;
    ctx.fillText('COLD DRINK', x + 36, 506);
  }
});

const plaqueTex = canvasTexture(768, 160, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, '#826b42');
  g.addColorStop(0.36, '#dcc692');
  g.addColorStop(0.55, '#a98c58');
  g.addColorStop(1, '#6f5834');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(55,42,25,.8)';
  ctx.lineWidth = 5;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.fillStyle = '#2f2a21';
  ctx.textAlign = 'center';
  ctx.font = `700 40px ${JP}`;
  ctx.fillText('星町三丁目  ·  HOSHI MART', w / 2, 73);
  ctx.font = `600 22px ${EN}`;
  ctx.fillText('RAINY NIGHT MINIATURE  /  1:100', w / 2, 115);
  ctx.textAlign = 'left';
});

const vendingLogo = canvasTexture(512, 256, (ctx, w, h) => {
  ctx.fillStyle = '#f0f4f2';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#123f47';
  ctx.font = `900 72px ${EN}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOSHI', w / 2, 110);
  ctx.fillStyle = '#e4574f';
  ctx.font = `900 42px ${JP}`;
  ctx.fillText('つめたい飲みもの', w / 2, 190);
  ctx.textAlign = 'left';
});

const alleySignTex = canvasTexture(256, 768, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#52232b');
  g.addColorStop(0.6, '#321c28');
  g.addColorStop(1, '#1d1520');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#e7b46b';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.fillStyle = '#efd9ad';
  ctx.font = `700 80px ${JP}`;
  ctx.textAlign = 'center';
  ctx.fillText('路地', w / 2, 122);
  ctx.fillStyle = '#e2634f';
  ctx.font = `700 34px ${JP}`;
  ctx.fillText('スナック', w / 2, 250);
  ctx.fillStyle = '#f4e3b7';
  ctx.font = `700 80px ${JP}`;
  ctx.fillText('星', w / 2, 370);
  ctx.fillStyle = '#e2634f';
  ctx.fillRect(30, 430, w - 60, 3);
  ctx.fillStyle = '#c8bbaa';
  ctx.font = `600 24px ${JP}`;
  ctx.fillText('営業中', w / 2, 494);
  ctx.fillStyle = '#e7b46b';
  ctx.font = `700 24px ${EN}`;
  ctx.fillText('OPEN', w / 2, 560);
  ctx.fillStyle = '#9f8670';
  ctx.font = `600 18px ${EN}`;
  ctx.fillText('2F', w / 2, 650);
  ctx.textAlign = 'left';
});

const norenTex = canvasTexture(512, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  const panels = ['#263b4b', '#2c4656', '#263b4b'];
  for (let i = 0; i < 3; i++) {
    const x = 10 + i * 166;
    ctx.fillStyle = panels[i];
    ctx.fillRect(x, 16, 154, 220);
    ctx.fillStyle = 'rgba(232,240,235,.9)';
    ctx.font = `700 72px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText(['路', '地', '星'][i], x + 77, 150);
    ctx.strokeStyle = 'rgba(203,215,208,.5)';
    ctx.lineWidth = 2;
    ctx.strokeRect(x + 8, 24, 138, 204);
  }
  ctx.textAlign = 'left';
});

const carSideTex = canvasTexture(768, 256, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#e9e2d4';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#1d4852';
  ctx.fillRect(0, 0, w, 26);
  ctx.fillRect(0, h - 32, w, 32);
  ctx.fillStyle = '#1d4852';
  ctx.font = `900 68px ${EN}`;
  ctx.textAlign = 'center';
  ctx.fillText('HOSHI MART', w / 2 + 20, 122);
  ctx.fillStyle = '#e4574f';
  starPath(ctx, 82, 104, 38, 17);
  ctx.fill();
  ctx.fillStyle = '#376b6e';
  ctx.font = `600 24px ${JP}`;
  ctx.fillText('星町三丁目店', w / 2, 170);
  ctx.textAlign = 'left';
});

const grillTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#2a3038';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#0a0d12';
  ctx.lineWidth = 8;
  for (let i = 10; i < w; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, h);
    ctx.stroke();
  }
  ctx.strokeStyle = '#6f7883';
  ctx.lineWidth = 2;
  for (let i = 10; i < w; i += 24) {
    ctx.beginPath();
    ctx.moveTo(i - 3, 0);
    ctx.lineTo(i - 3, h);
    ctx.stroke();
  }
  ctx.strokeStyle = '#1a1e25';
  ctx.lineWidth = 12;
  ctx.strokeRect(0, 0, w, h);
}, { repeat: [1, 1] });

const manholeTex = canvasTexture(512, 512, (ctx, w, h) => {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#252d36';
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 240, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#7d878e';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 226, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#121820';
  ctx.lineWidth = 8;
  for (let r = 52; r < 230; r += 38) {
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    ctx.beginPath();
    ctx.moveTo(w / 2 + Math.cos(a) * 50, h / 2 + Math.sin(a) * 50);
    ctx.lineTo(w / 2 + Math.cos(a) * 224, h / 2 + Math.sin(a) * 224);
    ctx.stroke();
  }
  ctx.fillStyle = '#7b858c';
  ctx.font = `600 28px ${JP}`;
  ctx.textAlign = 'center';
  ctx.fillText('星町 下水', w / 2, h / 2 + 9);
  ctx.textAlign = 'left';
});

const glowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.18, 'rgba(255,255,255,.72)');
  g.addColorStop(0.45, 'rgba(255,255,255,.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.68)');
  g.addColorStop(0.45, 'rgba(0,0,0,.30)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

const rippleTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);
  ctx.strokeStyle = 'rgba(197,228,245,.9)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(64, 64, 44, 30, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(197,228,245,.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(64, 64, 53, 38, 0, 0, Math.PI * 2);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
})();

const puddleTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  const rand = mulberry32(551);
  ctx.clearRect(0, 0, 512, 512);
  ctx.filter = 'blur(2px)';
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = 'rgba(255,255,255,.94)';
    ctx.beginPath();
    const cx = 250 + (rand() - 0.5) * 170;
    const cy = 250 + (rand() - 0.5) * 150;
    ctx.ellipse(cx, cy, 45 + rand() * 100, 24 + rand() * 60, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.filter = 'none';
  // speckles at the rim to break up the silhouette
  for (let i = 0; i < 70; i++) {
    ctx.globalAlpha = 0.3 + rand() * 0.55;
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(rand() * 512, rand() * 512, 2 + rand() * 8, 1 + rand() * 5, rand() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  return t;
})();

const reflectionTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 1024;
  const ctx = c.getContext('2d');
  const rand = mulberry32(42);
  ctx.clearRect(0, 0, 256, 1024);
  for (let i = 0; i < 78; i++) {
    const x = rand() * 256;
    const w = 1 + rand() * 10;
    const y = rand() * 120;
    const len = 180 + rand() * 820;
    const g = ctx.createLinearGradient(0, y, 0, y + len);
    g.addColorStop(0, `rgba(255,255,255,${0.10 + rand() * 0.34})`);
    g.addColorStop(0.2, `rgba(255,255,255,${0.06 + rand() * 0.19})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, len);
  }
  // a few horizontal lap marks
  for (let i = 0; i < 16; i++) {
    ctx.globalAlpha = 0.05 + rand() * 0.1;
    ctx.fillStyle = '#fff';
    ctx.fillRect(rand() * 200, rand() * 900, 30 + rand() * 90, 1 + rand() * 3);
  }
  ctx.globalAlpha = 1;
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
})();

/* ============================================================
   Render setup: cel ramp, materials, outline
   ============================================================ */

const ramp = new THREE.DataTexture(new Uint8Array([56, 126, 196, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = THREE.NearestFilter;
ramp.magFilter = THREE.NearestFilter;
ramp.generateMipmaps = false;
ramp.needsUpdate = true;

function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opts });
}

const outlineMat = new THREE.MeshBasicMaterial({
  color: 0x090d15,
  side: THREE.BackSide
});

const M = {
  asphalt: new THREE.MeshBasicMaterial({
    map: asphaltTex,
    color: 0xcfd9e5,
    transparent: true,
    opacity: 0.75,
    depthWrite: false
  }),
  paving: toon(0xaeb6c1, { map: pavingTex }),
  curb: toon(0x9ba4b1),
  concrete: toon(0x9da6b3),
  darkConcrete: toon(0x525e70),
  creamWall: toon(0xd8d0c2),
  creamShade: toon(0xb5afa4),
  tealWall: toon(0x1d4b54),
  tealDark: toon(0x102f38),
  trim: toon(0x263541),
  metal: toon(0x788494),
  metalDark: toon(0x3a4654),
  whiteMetal: toon(0xd7dce0),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0xb9dde4,
    transparent: true,
    opacity: 0.11,
    roughness: 0.06,
    metalness: 0.18,
    side: THREE.DoubleSide,
    depthWrite: false
  }),
  glassDark: new THREE.MeshPhysicalMaterial({
    color: 0x3d6878,
    transparent: true,
    opacity: 0.34,
    roughness: 0.12,
    metalness: 0.25,
    side: THREE.DoubleSide,
    depthWrite: false
  }),
  warmGlass: new THREE.MeshBasicMaterial({
    color: 0xffc878,
    transparent: true,
    opacity: 0.88
  }),
  interiorFloor: toon(0xb9ad99),
  interiorWall: toon(0xcabda6),
  shelf: toon(0x737b7d),
  shelfDark: toon(0x353f45),
  red: toon(0xd8554b),
  coral: toon(0xe2715f),
  yellow: toon(0xe5b84f),
  green: toon(0x4f8b70),
  blue: toon(0x446e9b),
  navy: toon(0x1d314d),
  rubber: toon(0x181c24),
  wood: toon(0x6f4d36),
  cork: toon(0x8f6944),
  brick: toon(0x4c5565, { map: brickTex }),
  black: new THREE.MeshBasicMaterial({ color: 0x090d13 }),
  warmEmissive: new THREE.MeshBasicMaterial({ color: 0xffdaa0, toneMapped: false }),
  coolEmissive: new THREE.MeshBasicMaterial({ color: 0xbdeff2, toneMapped: false }),
  coralEmissive: new THREE.MeshBasicMaterial({ color: 0xff7b68, toneMapped: false })
};

const world = new THREE.Group();
scene.add(world);

// Lightweight hooks used by the playable first-act prototype.
const INTERACTIVE = {};

const shadows = [];
function contactShadow(x, z, w, d, opacity = 0.45, y = 0.171) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity,
    depthWrite: false
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 4;
  world.add(m);
  shadows.push(m);
  return m;
}

function addOutline(mesh, scale = 1.016, material = outlineMat) {
  const o = new THREE.Mesh(mesh.geometry, material);
  o.scale.setScalar(scale);
  o.castShadow = false;
  o.receiveShadow = false;
  o.renderOrder = -1;
  mesh.add(o);
  return o;
}

function box(w, h, d, mat, x, y, z, parent = world, { outline = false, cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = receive;
  parent.add(m);
  if (outline) addOutline(m);
  return m;
}

function cyl(rt, rb, h, seg, mat, x, y, z, parent = world, { outline = false, cast = true } = {}) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  if (outline) addOutline(m, 1.03);
  return m;
}

function wallPlane(w, h, mat, x, y, z, rotY = 0, parent = world) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  parent.add(m);
  return m;
}

function groundPlane(w, d, mat, x, y, z, rotY = 0, parent = world) {
  const g = new THREE.PlaneGeometry(w, d);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, mat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function cylBetween(a, b, r, mat, parent = world, seg = 8, cast = true) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg), mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function addGlow(x, y, z, color, size, opacity = 0.65, parent = world) {
  const mat = new THREE.SpriteMaterial({
    map: glowTex,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  });
  const s = new THREE.Sprite(mat);
  s.position.set(x, y, z);
  s.scale.set(size, size, 1);
  s.renderOrder = 8;
  parent.add(s);
  return s;
}

function addLight(x, y, z, color, intensity, distance, decay = 1.7) {
  const l = new THREE.PointLight(color, intensity, distance, decay);
  l.position.set(x, y, z);
  world.add(l);
  return l;
}

/* ============================================================
   Sky and lighting
   ============================================================ */

const skyGeo = new THREE.SphereGeometry(44, 32, 20);
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide,
  depthWrite: false,
  uniforms: {
    topColor: { value: new THREE.Color(0x050a16) },
    midColor: { value: new THREE.Color(0x162540) },
    horizonColor: { value: new THREE.Color(0x354b6a) },
    warmHaze: { value: new THREE.Color(0x6b4f57) }
  },
  vertexShader: `
    varying vec3 vWorld;
    void main() {
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorld = wp.xyz;
      gl_Position = projectionMatrix * viewMatrix * wp;
    }
  `,
  fragmentShader: `
    varying vec3 vWorld;
    uniform vec3 topColor;
    uniform vec3 midColor;
    uniform vec3 horizonColor;
    uniform vec3 warmHaze;
    void main() {
      vec3 d = normalize(vWorld);
      float h = clamp(d.y, -0.15, 1.0);
      vec3 c = mix(horizonColor, midColor, smoothstep(-0.02, 0.32, h));
      c = mix(c, topColor, smoothstep(0.25, 0.9, h));
      float haze = pow(max(0.0, 1.0 - abs(h - 0.02) * 5.0), 4.0);
      c += warmHaze * haze * 0.26;
      float az = atan(d.z, d.x);
      c += vec3(0.03,0.05,0.08) * pow(max(0.0, sin(az + 0.8)), 3.0) * (1.0 - h) * 0.5;
      gl_FragColor = vec4(c, 1.0);
    }
  `
});
const sky = new THREE.Mesh(skyGeo, skyMat);
scene.add(sky);

// sparse stars, barely there
{
  const n = 170;
  const pos = new Float32Array(n * 3);
  const rand = mulberry32(891);
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const y = 0.18 + rand() * 0.75;
    const r = 38;
    const rr2 = Math.sqrt(Math.max(0, 1 - y * y));
    pos[i * 3] = Math.cos(a) * rr2 * r;
    pos[i * 3 + 1] = y * r;
    pos[i * 3 + 2] = Math.sin(a) * rr2 * r;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({
    color: 0xbcd4ff,
    size: 0.085,
    transparent: true,
    opacity: 0.55,
    sizeAttenuation: true,
    depthWrite: false,
    fog: false
  });
  scene.add(new THREE.Points(g, m));
}

// A soft moon sits far behind the little street.
{
  const moonCanvas = document.createElement('canvas');
  moonCanvas.width = 512;
  moonCanvas.height = 512;
  const ctx = moonCanvas.getContext('2d');
  const halo = ctx.createRadialGradient(256, 256, 30, 256, 256, 246);
  halo.addColorStop(0, 'rgba(255,244,210,.45)');
  halo.addColorStop(0.34, 'rgba(255,233,187,.17)');
  halo.addColorStop(0.72, 'rgba(180,205,235,.045)');
  halo.addColorStop(1, 'rgba(180,205,235,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 512, 512);
  const disc = ctx.createRadialGradient(236, 224, 10, 256, 256, 104);
  disc.addColorStop(0, '#fff8df');
  disc.addColorStop(0.62, '#f2e4be');
  disc.addColorStop(1, '#d8c79d');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(256, 256, 102, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 0.14;
  ctx.fillStyle = '#a89470';
  [[214, 226, 31, 20], [286, 278, 25, 17], [250, 304, 20, 14], [218, 286, 12, 9]].forEach(([x, y, rx, ry]) => {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0.4, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
  const moonTex = new THREE.CanvasTexture(moonCanvas);
  moonTex.colorSpace = THREE.SRGBColorSpace;
  const moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: moonTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
    toneMapped: false,
    fog: false
  }));
  moonSprite.position.set(-12.5, 15.2, -18.5);
  moonSprite.scale.set(4.4, 4.4, 1);
  scene.add(moonSprite);

  // a thin cloud wisp passing across the moon
  const wispCanvas = document.createElement('canvas');
  wispCanvas.width = 512;
  wispCanvas.height = 128;
  const wctx = wispCanvas.getContext('2d');
  const wg = wctx.createLinearGradient(0, 0, 512, 0);
  wg.addColorStop(0, 'rgba(255,255,255,0)');
  wg.addColorStop(0.2, 'rgba(210,225,243,.32)');
  wg.addColorStop(0.57, 'rgba(225,235,248,.48)');
  wg.addColorStop(0.85, 'rgba(203,220,240,.13)');
  wg.addColorStop(1, 'rgba(255,255,255,0)');
  wctx.fillStyle = wg;
  wctx.beginPath();
  wctx.ellipse(256, 64, 248, 38, 0, 0, Math.PI * 2);
  wctx.fill();
  const wispTex = new THREE.CanvasTexture(wispCanvas);
  wispTex.colorSpace = THREE.SRGBColorSpace;
  const wisp = new THREE.Sprite(new THREE.SpriteMaterial({
    map: wispTex,
    transparent: true,
    opacity: 0.26,
    depthWrite: false,
    toneMapped: false,
    fog: false
  }));
  wisp.position.set(-12.1, 14.6, -18.2);
  wisp.scale.set(7.6, 1.8, 1);
  scene.add(wisp);
}

const hemi = new THREE.HemisphereLight(0x6881b6, 0x080b12, 0.48);
scene.add(hemi);

const moonLight = new THREE.DirectionalLight(0xb4c9ff, 1.55);
moonLight.position.set(-7.5, 12, 8.5);
moonLight.castShadow = true;
moonLight.shadow.mapSize.set(2048, 2048);
moonLight.shadow.camera.left = -8.5;
moonLight.shadow.camera.right = 8.5;
moonLight.shadow.camera.top = 8.5;
moonLight.shadow.camera.bottom = -8.5;
moonLight.shadow.camera.near = 1;
moonLight.shadow.camera.far = 32;
moonLight.shadow.bias = -0.0006;
moonLight.shadow.normalBias = 0.025;
scene.add(moonLight);

const rimLight = new THREE.DirectionalLight(0x3d76ad, 0.62);
rimLight.position.set(8, 5, -9);
scene.add(rimLight);

let dawnLight = null;

const hallLight = new THREE.DirectionalLight(0xffb579, 0.18);
hallLight.position.set(-6, 3, 7);
scene.add(hallLight);

/* ============================================================
   Base plinth
   ============================================================ */

function roundedSquareShape(size, radius) {
  const s = new THREE.Shape();
  const h = size / 2;
  const r = radius;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

{
  const shape = roundedSquareShape(10.6, 0.16);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.44,
    bevelEnabled: true,
    bevelThickness: 0.045,
    bevelSize: 0.045,
    bevelSegments: 2,
    curveSegments: 8
  });
  geo.rotateX(-Math.PI / 2);
  const matSide = new THREE.MeshToonMaterial({ color: 0x27394f, gradientMap: ramp });
  const matTop = new THREE.MeshToonMaterial({ color: 0x334256, gradientMap: ramp });
  const plinth = new THREE.Mesh(geo, [matTop, matSide]);
  // ExtrudeGeometry's bevel extends 0.045 above the extrusion, so sit it just under the road.
  plinth.position.y = -0.485;
  plinth.receiveShadow = true;
  plinth.castShadow = true;
  world.add(plinth);

  // brass trim ring around the plinth
  const trimShape = roundedSquareShape(10.58, 0.2);
  const hole = roundedSquareShape(10.46, 0.16);
  trimShape.holes.push(hole);
  const trimGeo = new THREE.ExtrudeGeometry(trimShape, {
    depth: 0.025,
    bevelEnabled: false,
    curveSegments: 8
  });
  trimGeo.rotateX(-Math.PI / 2);
  const trimMat = new THREE.MeshBasicMaterial({ color: 0xd0b479, transparent: true, opacity: 0.86 });
  const trim = new THREE.Mesh(trimGeo, trimMat);
  trim.position.y = -0.022;
  world.add(trim);

  // faint reflected light on the front plinth face
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(8.6, 0.32),
    new THREE.MeshBasicMaterial({
      color: 0x4d6f84,
      transparent: true,
      opacity: 0.16,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  wash.position.set(0, -0.2, 5.305);
  world.add(wash);

  // Maker's plaque on the front rim
  const plaqueMat = new THREE.MeshBasicMaterial({ map: plaqueTex });
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.25, 0.47), plaqueMat);
  plaque.position.set(0.0, -0.265, 5.31);
  world.add(plaque);
}

// dark under-shadow just beneath the plinth
{
  const g = new THREE.PlaneGeometry(12.6, 12.6);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.72,
    depthWrite: false
  }));
  m.position.y = -0.56;
  world.add(m);
}

/* ============================================================
   Reflective wet ground
   ============================================================ */

{
  const mirror = new Reflector(new THREE.PlaneGeometry(10.25, 10.25), {
    clipBias: 0.003,
    textureWidth: 384,
    textureHeight: 384,
    color: 0x9dabbd
  });
  mirror.rotation.x = -Math.PI / 2;
  mirror.position.y = 0.008;
  world.add(mirror);

  const asphaltPlane = new THREE.Mesh(new THREE.PlaneGeometry(10.24, 10.24), M.asphalt);
  asphaltPlane.rotation.x = -Math.PI / 2;
  asphaltPlane.position.y = 0.014;
  asphaltPlane.renderOrder = -2;
  asphaltPlane.receiveShadow = true;
  world.add(asphaltPlane);

  // broad cold sheen
  const sheen = new THREE.Mesh(
    new THREE.PlaneGeometry(10.2, 10.2),
    new THREE.MeshBasicMaterial({
      color: 0x5c89a4,
      transparent: true,
      opacity: 0.035,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    })
  );
  sheen.rotation.x = -Math.PI / 2;
  sheen.position.y = 0.02;
  sheen.renderOrder = 3;
  world.add(sheen);
}

/* ============================================================
   Sidewalk L with rounded curb corner
   ============================================================ */

function sidewalkShape() {
  const pts = [];
  pts.push([-5.11, 0.95]);
  pts.push([-5.11, 2.40]);
  pts.push([1.70, 2.40]);
  for (let i = 1; i <= 10; i++) {
    const t = (i / 10) * Math.PI * 0.5;
    pts.push([1.70 + Math.sin(t) * 0.70, 1.70 + Math.cos(t) * 0.70]);
  }
  pts.push([2.40, -5.11]);
  pts.push([0.95, -5.11]);
  pts.push([0.95, 0.95]);
  pts.push([-5.11, 0.95]);

  const s = new THREE.Shape();
  pts.forEach(([x, z], i) => {
    if (i === 0) s.moveTo(x, -z);
    else s.lineTo(x, -z);
  });
  s.closePath();
  return s;
}

{
  const shape = sidewalkShape();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.16,
    bevelEnabled: false,
    curveSegments: 8
  });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, [M.paving, M.curb]);
  mesh.position.y = 0.0;
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  world.add(mesh);

  // thin painted curb line
  const curbLineMat = new THREE.MeshBasicMaterial({ color: 0xdad3bd, transparent: true, opacity: 0.36 });
  const curbA = new THREE.Mesh(new THREE.PlaneGeometry(6.7, 0.07), curbLineMat);
  curbA.rotation.x = -Math.PI / 2;
  curbA.position.set(-1.73, 0.166, 2.42);
  world.add(curbA);

  // gutter grates along the curb
  for (let i = 0; i < 5; i++) {
    const x = -4.2 + i * 1.25;
    const gmat = new THREE.MeshBasicMaterial({ map: grillTex, color: 0x98a3ac });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.18), gmat);
    g.rotation.x = -Math.PI / 2;
    g.position.set(x, 0.026, 2.49);
    world.add(g);
  }
  for (let i = 0; i < 4; i++) {
    const gmat = new THREE.MeshBasicMaterial({ map: grillTex, color: 0x98a3ac });
    const g = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.9), gmat);
    g.rotation.x = -Math.PI / 2;
    g.position.set(2.49, 0.026, -1.5 - i * 1.05);
    world.add(g);
  }

  // tactile paving near the crossing
  const tactMat = new THREE.MeshBasicMaterial({ map: tactileTex, color: 0xffffff });
  [
    [1.87, 2.08, 0.52, 0.34, 0],
    [2.08, 1.87, 0.34, 0.52, 0],
    [1.48, 2.14, 0.52, 0.3, 0],
    [2.14, 1.42, 0.3, 0.52, 0]
  ].forEach(([x, z, w, d, r]) => {
    const t = new THREE.Mesh(new THREE.PlaneGeometry(w, d), tactMat);
    t.rotation.x = -Math.PI / 2;
    t.rotation.z = r;
    t.position.set(x, 0.167, z);
    world.add(t);
  });
}

/* ============================================================
   Road paint
   ============================================================ */

const paintMat = new THREE.MeshBasicMaterial({
  color: 0xcbd4da,
  transparent: true,
  opacity: 0.62,
  depthWrite: false
});

// crosswalk across the front road
for (let i = 0; i < 5; i++) {
  const z = 2.63 + i * 0.39;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.66, 0.24), paintMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(3.72, 0.027, z);
  world.add(m);
}
// crosswalk across the side road
for (let i = 0; i < 5; i++) {
  const x = 2.63 + i * 0.39;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 1.66), paintMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, 0.028, 3.72);
  world.add(m);
}

// centre dashes and edge lines
for (let i = 0; i < 5; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.09), paintMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(-4.2 + i * 1.7, 0.025, 3.58);
  world.add(m);
}
for (let i = 0; i < 3; i++) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 1.2), paintMat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(3.58, 0.025, -4.0 + i * 1.5);
  world.add(m);
}

// stop markings
{
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.48), new THREE.MeshBasicMaterial({
    map: stopTex,
    transparent: true,
    opacity: 0.8,
    depthWrite: false
  }));
  m.rotation.x = -Math.PI / 2;
  m.rotation.z = Math.PI;
  m.position.set(3.7, 0.03, 2.62);
  world.add(m);

  const pMat = new THREE.MeshBasicMaterial({
    map: parkingTex,
    transparent: true,
    opacity: 0.78,
    depthWrite: false
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 2.35), pMat);
  p.rotation.x = -Math.PI / 2;
  p.position.set(4.1, 0.031, -0.5);
  world.add(p);
}

// manhole cover
{
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.46, 32), new THREE.MeshBasicMaterial({
    map: manholeTex,
    transparent: true,
    opacity: 0.9
  }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(-1.45, 0.029, 3.35);
  world.add(m);
}

/* ============================================================
   Main store — shell and structure
   ============================================================ */

const store = new THREE.Group();
world.add(store);
INTERACTIVE.store = store;

const FP = {
  left: -4.25,
  right: 1.15,
  back: -4.25,
  front: 0.95,
  diagA: new THREE.Vector2(1.15, -0.05),
  diagB: new THREE.Vector2(0.15, 0.95)
};

function storeFootprintShape(inset = 0) {
  const s = new THREE.Shape();
  const l = FP.left + inset;
  const r = FP.right - inset;
  const b = FP.back + inset;
  const f = FP.front - inset;
  s.moveTo(l, -b);
  s.lineTo(r, -b);
  s.lineTo(r, -0.05);
  s.lineTo(0.15, -f);
  s.lineTo(l, -f);
  s.closePath();
  return s;
}

// foundation slab
{
  const shape = storeFootprintShape(-0.06);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const slab = new THREE.Mesh(geo, [M.paving, M.curb]);
  slab.position.y = 0.14;
  slab.receiveShadow = true;
  slab.castShadow = true;
  store.add(slab);
}

// interior floor
{
  const shape = storeFootprintShape(0.12);
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(geo, toon(0xd8cfbf, { map: pavingTex }));
  floor.position.y = 0.165;
  floor.receiveShadow = true;
  store.add(floor);
}

// ground floor structural frame
const storeFrame = [
  // corners
  [FP.left + 0.07, 0.24, FP.front - 0.07, 0.14, 3.05, 0.14],
  [FP.right - 0.07, 0.24, FP.front - 0.07, 0.14, 3.05, 0.14],
  [FP.right - 0.07, 0.24, FP.back + 0.07, 0.14, 3.05, 0.14],
  [FP.left + 0.07, 0.24, FP.back + 0.07, 0.14, 3.05, 0.14]
];
storeFrame.forEach(([x, y, z, w, h, d]) => box(w, h, d, M.tealDark, x, y, z, store, { outline: true }));

// warm interior shell
{
  const wallH = 2.82;
  box(5.15, wallH, 0.1, M.interiorWall, -1.55, 0.17 + wallH / 2, -4.14, store, { cast: false });
  box(0.1, wallH, 4.1, M.interiorWall, -4.14, 0.17 + wallH / 2, -2.0, store, { cast: false });
  box(4.95, 0.07, 4.0, toon(0xb9ac97), -1.58, 2.86, -2.05, store, { cast: false });
  // lower wall band gives the shop depth behind the glass
  box(5.0, 0.42, 0.06, toon(0x8e7f6c), -1.58, 0.39, -4.06, store, { cast: false });
}

// glass curtains
{
  const frontGlass = wallPlane(4.25, 2.67, M.glass, -2.02, 1.52, 0.972, 0, store);
  frontGlass.renderOrder = 6;
  const sideGlass = wallPlane(3.9, 2.67, M.glass, 1.172, 1.52, -2.12, Math.PI / 2, store);
  sideGlass.renderOrder = 6;

  // window mullions
  [-3.15, -1.62].forEach((x) => {
    box(0.055, 2.72, 0.06, M.metalDark, x, 1.52, 0.992, store, { outline: false });
  });
  [-1.55, -2.95].forEach((z) => {
    box(0.06, 2.72, 0.055, M.metalDark, 1.192, 1.52, z, store, { outline: false });
  });
  // top and bottom rails
  box(4.3, 0.075, 0.08, M.metalDark, -2.02, 2.88, 0.997, store);
  box(4.3, 0.09, 0.08, M.metalDark, -2.02, 0.21, 0.997, store);
  box(0.08, 0.075, 3.95, M.metalDark, 1.197, 2.88, -2.12, store);
  box(0.08, 0.09, 3.95, M.metalDark, 1.197, 0.21, -2.12, store);

  // cool LED strip washing the pavement under the glazing
  const ledMat = new THREE.MeshBasicMaterial({ color: 0x79d7d8, toneMapped: false, transparent: true, opacity: 0.55 });
  box(4.2, 0.018, 0.022, ledMat, -2.02, 0.226, 1.006, store, { cast: false });
  box(0.022, 0.018, 3.9, ledMat, 1.205, 0.226, -2.12, store, { cast: false });

  // glass reflection streaks
  const streakMat = new THREE.MeshBasicMaterial({
    map: reflectionTex,
    color: 0xbfe8ef,
    transparent: true,
    opacity: 0.10,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 2.4), streakMat);
  sg.position.set(-3.0, 1.55, 1.008);
  sg.renderOrder = 7;
  store.add(sg);
}

/* ---- diagonal glass corner + sliding doors ---- */
const diagRot = Math.PI / 4;
const diagCenter = new THREE.Vector3(0.65, 0, 0.45);
const diagNormal = new THREE.Vector3(1, 0, 1).normalize();
const diagTangent = new THREE.Vector3(1, 0, -1).normalize();

function diagBox(w, h, d, mat, offsetT, y, offsetN, parent = store, opts = {}) {
  const m = box(w, h, d, mat, 0, 0, 0, parent, opts);
  m.position.set(
    diagCenter.x + diagTangent.x * offsetT + diagNormal.x * offsetN,
    y,
    diagCenter.z + diagTangent.z * offsetT + diagNormal.z * offsetN
  );
  m.rotation.y = diagRot;
  return m;
}

{
  // corner frame
  diagBox(1.52, 0.10, 0.10, M.tealDark, 0, 2.89, 0.01);
  diagBox(1.52, 0.10, 0.10, M.tealDark, 0, 0.20, 0.01);
  diagBox(0.10, 2.80, 0.10, M.tealDark, -0.72, 1.53, 0.01);
  diagBox(0.10, 2.80, 0.10, M.tealDark, 0.72, 1.53, 0.01);

  // fixed sidelights
  diagBox(0.20, 2.60, 0.04, M.glass, -0.57, 1.53, 0.03).renderOrder = 6;
  diagBox(0.20, 2.60, 0.04, M.glass, 0.57, 1.53, 0.03).renderOrder = 6;

  // twin sliding doors, one slid open
  diagBox(0.55, 2.48, 0.045, M.glass, -0.24, 1.48, 0.05).renderOrder = 6;
  diagBox(0.55, 2.48, 0.045, M.glass, 0.35, 1.48, 0.05).renderOrder = 6;
  // door frames
  [-0.51, 0.03, 0.63].forEach((t) => {
    diagBox(0.04, 2.54, 0.055, M.metal, t, 1.49, 0.06);
  });
  diagBox(1.2, 0.05, 0.055, M.metal, 0.06, 2.76, 0.06);
  diagBox(1.2, 0.05, 0.055, M.metal, 0.06, 0.22, 0.06);
  // handles
  diagBox(0.018, 0.62, 0.035, M.metal, 0.03, 1.38, 0.085);
  diagBox(0.018, 0.62, 0.035, M.metal, -0.18, 1.38, 0.085);

  // warm interior panel behind the sliding doors, so the entrance reads as a lit threshold
  diagBox(
    1.12, 2.42, 0.03,
    new THREE.MeshBasicMaterial({
      color: 0xffc986,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    }),
    0.03, 1.46, -0.44
  ).renderOrder = 5;
  addLight(0.55, 1.9, 0.42, 0xffc887, 13, 3.2, 1.8);

  // automatic door sign
  const ds = diagBox(0.98, 0.25, 0.015, new THREE.MeshBasicMaterial({ map: automaticDoorTex, toneMapped: false }), 0.06, 2.54, 0.12);
  ds.renderOrder = 7;
  // light line at the threshold
  diagBox(1.16, 0.018, 0.025, new THREE.MeshBasicMaterial({ color: 0xffd9a2, toneMapped: false, transparent: true, opacity: 0.72 }), 0.03, 0.195, 0.09);

  // sticker on the glass
  const st = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.45), new THREE.MeshBasicMaterial({
    map: doorStickerTex,
    transparent: true,
    depthWrite: false
  }));
  st.position.set(-3.35, 1.24, 1.004);
  st.renderOrder = 7;
  store.add(st);

  // warm downlight over the entrance
  diagBox(0.42, 0.035, 0.18, M.warmEmissive, 0, 2.855, 0.22);
  addGlow(0.68, 2.54, 0.78, 0xffd19a, 1.15, 0.26, store);
  addLight(0.68, 2.35, 0.62, 0xffcb92, 8, 3.0, 1.8);

  // warm light pool at the threshold
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.7), new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xffb873,
    transparent: true,
    opacity: 0.17,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  }));
  spill.rotation.x = -Math.PI / 2;
  spill.position.set(0.86, 0.176, 1.02);
  spill.renderOrder = 6;
  store.add(spill);

  // doormat
  const mat = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 0.72), new THREE.MeshBasicMaterial({
    map: matTex
  }));
  mat.rotation.x = -Math.PI / 2;
  mat.rotation.z = -diagRot;
  mat.position.set(diagCenter.x + diagNormal.x * 0.48, 0.172, diagCenter.z + diagNormal.z * 0.48);
  mat.receiveShadow = true;
  store.add(mat);
}

/* ---- window posters ---- */
{
  const addPoster = (tex, w, h, x, y, z, rotY = 0) => {
    const m = wallPlane(w, h, new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    }), x, y, z, rotY, store);
    m.renderOrder = 7;
    return m;
  };
  addPoster(posterOden, 0.62, 0.88, -1.02, 1.15, 1.006);
  addPoster(posterSweet, 0.56, 0.80, -0.32, 1.18, 1.006);
  addPoster(posterAtm, 0.52, 0.74, 1.208, 1.20, -0.98, Math.PI / 2);
  addPoster(posterOden, 0.55, 0.78, 1.208, 1.19, -2.22, Math.PI / 2);

  // neon OPEN tag, tucked above the posters
  const neonTex = canvasTexture(384, 160, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.shadowBlur = 22;
    ctx.shadowColor = '#ff745f';
    ctx.strokeStyle = '#ff8570';
    ctx.lineWidth = 7;
    rr(ctx, 18, 24, w - 36, h - 48, 16);
    ctx.stroke();
    ctx.fillStyle = '#ffb098';
    ctx.font = `900 65px ${EN}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('OPEN', w / 2 - 34, h / 2 + 3);
    ctx.fillStyle = '#ffd8a8';
    ctx.font = `700 28px ${EN}`;
    ctx.fillText('24H', w / 2 + 116, h / 2 + 6);
    ctx.textAlign = 'left';
  });
  const neon = wallPlane(0.9, 0.375, new THREE.MeshBasicMaterial({
    map: neonTex,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    toneMapped: false
  }), -0.62, 2.23, 1.01, 0, store);
  neon.renderOrder = 8;
  addGlow(-0.62, 2.24, 1.08, 0xff775f, 1.55, 0.24, store);

  // little blue ATM blade on the side elevation
  const atmBlade = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.95), new THREE.MeshBasicMaterial({
    map: canvasTexture(192, 512, (ctx, w, h) => {
      ctx.fillStyle = '#174049';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#9ae3e2';
      ctx.lineWidth = 5;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.fillStyle = '#d9fbf7';
      ctx.font = `700 52px ${JP}`;
      ctx.textAlign = 'center';
      ctx.fillText('A', w / 2, 132);
      ctx.fillText('T', w / 2, 210);
      ctx.fillText('M', w / 2, 288);
      ctx.fillStyle = '#78cecd';
      ctx.font = `600 28px ${EN}`;
      ctx.fillText('24h', w / 2, 386);
      ctx.textAlign = 'left';
    }),
    toneMapped: false,
    side: THREE.DoubleSide
  }));
  atmBlade.position.set(1.30, 2.18, -1.23);
  atmBlade.rotation.y = Math.PI / 2;
  store.add(atmBlade);
  addGlow(1.34, 2.18, -1.23, 0x7ed9d8, 0.9, 0.22, store);
}

/* ---- interior shelving and stock ---- */
{
  const shelfZ = [-0.72, -1.84, -2.96];
  shelfZ.forEach((z) => {
    // uprights
    box(0.05, 1.45, 0.42, M.shelfDark, -4.02, 0.88, z, store, { cast: false });
    box(0.05, 1.45, 0.42, M.shelfDark, 0.86, 0.88, z, store, { cast: false });
    [0.33, 0.78, 1.23, 1.62].forEach((y) => {
      box(4.84, 0.055, 0.45, M.shelf, -1.58, y, z, store, { cast: false });
    });
  });

  // products, instanced for speed
  const count = 230;
  const pGeo = new THREE.BoxGeometry(1, 1, 1);
  const pMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: ramp });
  const inst = new THREE.InstancedMesh(pGeo, pMat, count);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const colors = [0xf5e4bb, 0xd14e44, 0x2f826c, 0xe6b12f, 0x3f74a4, 0xd6677f, 0x53783f, 0xf1d9c2, 0x8a4f69];
  let idx = 0;
  shelfZ.forEach((z, row) => {
    for (let level = 0; level < 3; level++) {
      const baseY = [0.36, 0.81, 1.26][level];
      for (let i = 0; i < 26 && idx < count; i++) {
        const x = -3.85 + i * 0.182 + (Math.random() - 0.5) * 0.03;
        const h = 0.18 + Math.random() * 0.17;
        const w = 0.085 + Math.random() * 0.085;
        const d = 0.17 + Math.random() * 0.16;
        dummy.position.set(x, baseY + h / 2, z + (Math.random() - 0.5) * 0.12);
        dummy.rotation.set(0, (Math.random() - 0.5) * 0.1, 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
        inst.setColorAt(idx, new THREE.Color(colors[(idx + row + level) % colors.length]));
        idx++;
      }
    }
  });
  inst.count = idx;
  store.add(inst);

  // magazine rack near the front window
  const rack = new THREE.Group();
  rack.position.set(-3.55, 0.18, 0.05);
  rack.rotation.y = -0.08;
  store.add(rack);
  box(1.15, 0.07, 0.55, M.shelfDark, 0, 0.86, 0, rack, { cast: false });
  box(1.15, 0.07, 0.55, M.shelfDark, 0, 0.53, 0.04, rack, { cast: false });
  for (let i = 0; i < 9; i++) {
    const colorsM = [0xefdfc1, 0xdb6a5e, 0x719bae, 0xe2c05d, 0x5e7d6e, 0xf0d3ce];
    box(0.105, 0.26, 0.035, toon(colorsM[i % colorsM.length]), -0.48 + i * 0.12, 0.70, 0.24, rack, { cast: false });
  }

  // counter / register at the corner
  const counter = new THREE.Group();
  counter.position.set(-0.15, 0.17, -0.62);
  counter.rotation.y = Math.PI / 4;
  store.add(counter);
  INTERACTIVE.counter = counter;
  box(1.35, 0.85, 0.58, M.wood, 0, 0.425, 0, counter, { outline: true });
  box(1.43, 0.07, 0.66, toon(0xd9cbb3), 0, 0.90, 0, counter);
  box(0.48, 0.27, 0.38, M.metalDark, 0.25, 1.08, 0.02, counter, { outline: true });
  box(0.32, 0.14, 0.02, M.coolEmissive, 0.22, 1.12, 0.215, counter);
  box(0.42, 0.30, 0.34, M.coolEmissive, -0.36, 1.08, 0.02, counter);
  box(0.30, 0.08, 0.02, M.coral, 0.02, 1.02, 0.30, counter, { cast: false });

  // hot snack warmer glow
  const warmer = box(0.78, 0.45, 0.46, new THREE.MeshBasicMaterial({ color: 0xffc274, toneMapped: false }), -1.05, 1.11, 0.06, store);
  warmer.material.transparent = true;
  warmer.material.opacity = 0.72;
  box(0.82, 0.05, 0.5, M.metalDark, -1.05, 1.35, 0.06, store);

  // low open case right inside the corner glazing
  const display = new THREE.Group();
  display.position.set(0.22, 0.17, 0.36);
  display.rotation.y = diagRot;
  store.add(display);
  box(1.08, 0.12, 0.46, M.tealDark, 0, 0.06, 0, display, { cast: false });
  box(1.04, 0.06, 0.44, M.metal, 0, 0.62, 0, display, { cast: false });
  box(1.06, 0.05, 0.46, M.coolEmissive, 0, 0.92, -0.15, display, { cast: false });
  box(0.04, 0.78, 0.04, M.metalDark, -0.5, 0.45, 0.19, display, { cast: false });
  box(0.04, 0.78, 0.04, M.metalDark, 0.5, 0.45, 0.19, display, { cast: false });
  const caseColors = [0xd65d4e, 0xe9c451, 0x568a7a, 0xf1e1c1, 0x4e7ea3, 0xd1878e];
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 7; i++) {
      const c = new THREE.Mesh(
        new THREE.BoxGeometry(0.11, 0.16 + (i % 2) * 0.05, 0.12),
        toon(caseColors[(row * 3 + i) % caseColors.length])
      );
      c.position.set(-0.42 + i * 0.14, 0.18 + row * 0.25, 0.02 + (row % 2) * 0.08);
      c.rotation.y = (i % 2) * 0.18 - 0.09;
      c.castShadow = true;
      display.add(c);
    }
  }
  // price rail
  box(0.95, 0.06, 0.02, new THREE.MeshBasicMaterial({ color: 0xf4e9d1, toneMapped: false }), 0, 0.72, 0.225, display, { cast: false });

  // ceiling light strips
  [-3.7, -2.4, -1.0].forEach((z) => {
    box(3.6, 0.045, 0.14, M.warmEmissive, -1.55, 2.81, z, store, { cast: false });
  });
  addGlow(-1.55, 2.55, -1.6, 0xffcb88, 4.8, 0.18, store);
}

/* ---- cooler wall ---- */
{
  const cooler = wallPlane(3.3, 2.2, new THREE.MeshBasicMaterial({ map: coolerTex }), -1.55, 1.48, -4.075, 0, store);
  cooler.renderOrder = 3;
  box(3.4, 0.09, 0.08, M.metalDark, -1.55, 2.61, -4.02, store, { cast: false });
  box(3.4, 0.09, 0.08, M.metalDark, -1.55, 0.34, -4.02, store, { cast: false });
}

/* ---- hanging aisle signs ---- */
{
  const aisleTexts = [
    { text: 'おにぎり', sub: 'RICE BALL', x: -2.55, color: '#244a50' },
    { text: '飲料', sub: 'DRINKS', x: -0.45, color: '#b85145' }
  ];
  aisleTexts.forEach((a) => {
    const tex = canvasTexture(512, 160, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = a.color;
      rr(ctx, 4, 4, w - 8, h - 8, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(242,226,193,.8)';
      ctx.lineWidth = 4;
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#f6ead4';
      ctx.font = `700 58px ${JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(a.text, w / 2, 70);
      ctx.font = `600 19px ${EN}`;
      ctx.fillText(a.sub, w / 2, 122);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    });
    const board = wallPlane(0.95, 0.3, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }), a.x, 2.08, -1.7, 0, store);
    board.renderOrder = 5;
    box(0.012, 0.7, 0.012, M.metalDark, a.x - 0.38, 2.48, -1.7, store, { cast: false });
    box(0.012, 0.7, 0.012, M.metalDark, a.x + 0.38, 2.48, -1.7, store, { cast: false });
  });
}

/* ---- canopy ---- */
{
  // front
  box(4.6, 0.08, 0.92, M.tealDark, -2.06, 2.96, 1.40, store, { outline: true });
  box(4.6, 0.16, 0.05, M.tealDark, -2.06, 2.89, 1.84, store);
  // side
  box(0.92, 0.08, 4.25, M.tealDark, 1.59, 2.96, -2.17, store, { outline: true });
  box(0.05, 0.16, 4.25, M.tealDark, 2.03, 2.89, -2.17, store);
  // diagonal
  const dCanopy = diagBox(1.65, 0.08, 0.62, M.tealDark, 0, 2.96, 0.28);
  addOutline(dCanopy);
  diagBox(1.7, 0.16, 0.05, M.tealDark, 0, 2.89, 0.57);

  // canopy underside warm strips
  box(4.2, 0.025, 0.25, M.warmEmissive, -2.06, 2.905, 1.18, store, { cast: false });
  box(0.25, 0.025, 3.9, M.warmEmissive, 1.42, 2.905, -2.17, store, { cast: false });
  diagBox(0.18, 0.025, 1.15, M.warmEmissive, -0.35, 2.905, 0.22);

  // support rods
  const rods = [
    [[-3.95, 2.42, 0.98], [-3.95, 2.90, 1.77]],
    [[-0.25, 2.42, 0.98], [-0.25, 2.90, 1.77]],
    [[1.15, 2.42, -1.45], [1.98, 2.90, -1.45]],
    [[1.15, 2.42, -3.4], [1.98, 2.90, -3.4]]
  ];
  rods.forEach(([a, b]) => cylBetween(new THREE.Vector3(...a), new THREE.Vector3(...b), 0.018, M.metalDark, store, 6));
}

/* ---- sign band and signs ---- */
{
  // dark fascia band
  box(4.85, 0.82, 0.17, M.tealWall, -1.62, 3.42, 1.01, store, { outline: true });
  box(0.17, 0.82, 4.02, M.tealWall, 1.10, 3.42, -2.12, store, { outline: true });
  diagBox(1.6, 0.82, 0.17, M.tealWall, 0.0, 3.42, 0.01);

  // lightbox frames
  const signFrame = new THREE.MeshToonMaterial({ color: 0x133c45, gradientMap: ramp });
  box(4.28, 0.79, 0.10, signFrame, -2.03, 3.43, 1.11, store, { outline: true });
  box(0.10, 0.79, 3.70, signFrame, 1.205, 3.43, -2.12, store, { outline: true });

  const signMatFront = new THREE.MeshBasicMaterial({ map: mainSignTex, toneMapped: false });
  wallPlane(4.18, 0.70, signMatFront, -2.03, 3.43, 1.168, 0, store);
  const sideSign = wallPlane(3.6, 0.70, signMatFront, 1.263, 3.43, -2.12, Math.PI / 2, store);

  // corner medallion instead of a third wordmark, keeps the doorway uncluttered
  const emblemTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#123f47';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 104, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#f2c14e';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 100, 0, Math.PI * 2);
    ctx.stroke();
    starPath(ctx, w / 2, h / 2, 65, 28);
    ctx.fillStyle = '#f2c14e';
    ctx.fill();
  });
  const diaSign = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.58), new THREE.MeshBasicMaterial({
    map: emblemTex,
    transparent: true,
    toneMapped: false
  }));
  diaSign.position.set(
    diagCenter.x + diagNormal.x * 0.155,
    3.43,
    diagCenter.z + diagNormal.z * 0.155
  );
  diaSign.rotation.y = diagRot;
  store.add(diaSign);

  // sign glows
  addGlow(-2.03, 3.45, 1.35, 0xffdfae, 5.6, 0.27, store);
  addGlow(1.45, 3.45, -2.12, 0xffdfae, 4.9, 0.24, store);
  addGlow(1.05, 3.45, 0.88, 0xffd18d, 2.8, 0.27, store);
  addGlow(-0.05, 3.45, 1.31, 0xff816d, 1.05, 0.16, store);
  addGlow(-1.7, 1.35, 1.28, 0xffc98f, 4.2, 0.10, store);
  addGlow(-3.12, 4.46, 1.28, 0xffb974, 1.55, 0.13, store);
  addGlow(-1.55, 4.46, 1.28, 0xffb974, 1.55, 0.13, store);

  // small blade sign projecting from the side elevation, away from the entrance
  box(0.50, 1.16, 0.10, M.tealWall, 1.40, 2.18, -0.42, store, { outline: true });
  const vsMat = new THREE.MeshBasicMaterial({ map: verticalSignTex, toneMapped: false });
  const vs1 = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.06), vsMat);
  vs1.position.set(1.40, 2.18, -0.365);
  store.add(vs1);
  const vs2 = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.06), vsMat);
  vs2.position.set(1.40, 2.18, -0.475);
  vs2.rotation.y = Math.PI;
  store.add(vs2);
  addGlow(1.40, 2.20, -0.24, 0xffb58f, 1.25, 0.26, store);
  // bracket back to the wall
  box(0.22, 0.04, 0.04, M.metalDark, 1.26, 2.80, -0.42, store, { cast: false });
}

/* ---- upper floor ---- */
{
  const shape = storeFootprintShape(0.02);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 1.46, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const upper = new THREE.Mesh(geo, M.creamWall);
  upper.position.y = 3.84;
  upper.castShadow = true;
  upper.receiveShadow = true;
  store.add(upper);
  addOutline(upper, 1.004);

  // horizontal trim lines
  box(4.95, 0.09, 0.08, M.trim, -1.62, 4.88, 1.012, store, { cast: false });
  box(0.08, 0.09, 4.02, M.trim, 1.10, 4.88, -2.12, store, { cast: false });
  // panel seams
  [-3.3, -2.2, -1.1, 0.0].forEach((x) => {
    box(0.018, 0.88, 0.02, M.trim, x, 4.46, 1.018, store, { cast: false });
  });

  // windows
  const winMat = new THREE.MeshBasicMaterial({ map: windowTex, toneMapped: false });
  const frameMat = M.tealDark;
  const addWindow = (x, y, z, rotY = 0, w = 0.98, h = 0.94) => {
    // thin four-sided frame, so the warm room stays visible
    const nx = Math.sin(rotY);
    const nz = Math.cos(rotY);
    wallPlane(w, h, winMat, x + nx * 0.045, y, z + nz * 0.045, rotY, store);
    const bar = (bw, bh, ox, oy) => {
      const b = box(bw, bh, 0.07, frameMat, x + nx * 0.06 + Math.cos(rotY) * ox, y + oy, z + nz * 0.06 - Math.sin(rotY) * ox, store);
      b.rotation.y = rotY;
    };
    bar(w + 0.10, 0.07, 0, h / 2 + 0.05);
    bar(w + 0.10, 0.08, 0, -h / 2 - 0.05);
    bar(0.07, h + 0.1, -w / 2 - 0.04, 0);
    bar(0.07, h + 0.1, w / 2 + 0.04, 0);
    bar(0.035, h, 0, 0);
  };
  addWindow(-3.12, 4.49, 1.03, 0, 1.0, 0.92);
  addWindow(-1.55, 4.49, 1.03, 0, 1.0, 0.92);
  addWindow(1.11, 4.47, -2.48, Math.PI / 2, 1.1, 0.9);

  // small balcony in front of the right window
  box(2.0, 0.10, 0.44, M.creamShade, -1.35, 4.02, 1.20, store);
  box(2.0, 0.045, 0.045, M.metalDark, -1.35, 4.38, 1.40, store);
  for (let i = 0; i < 10; i++) {
    box(0.026, 0.34, 0.026, M.metalDark, -2.28 + i * 0.207, 4.20, 1.40, store, { cast: false });
  }
  // balcony planter
  box(0.43, 0.25, 0.25, M.wood, -2.05, 4.19, 1.27, store, { outline: true });
  for (let i = 0; i < 5; i++) {
    const leaf = cyl(0.08, 0.10, 0.3 + (i % 2) * 0.11, 6, M.green, -2.2 + i * 0.07, 4.43, 1.26 + (i % 2) * 0.05, store, { cast: false });
    leaf.rotation.z = -0.5 + i * 0.26;
  }

  // small AC unit on wall
  const ac = new THREE.Group();
  ac.position.set(1.24, 4.36, -0.62);
  ac.rotation.y = Math.PI / 2;
  store.add(ac);
  box(0.78, 0.55, 0.30, M.whiteMetal, 0, 0, 0, ac, { outline: true });
  const fanTex = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d9dfe0';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7b888f';
    ctx.lineWidth = 8;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 72, i * 1.256, i * 1.256 + 0.9);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#8b979b';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 14, 0, Math.PI * 2);
    ctx.fill();
  });
  wallPlane(0.58, 0.42, new THREE.MeshBasicMaterial({ map: fanTex }), 0, 0, 0.155, 0, ac);
  // drip pipe
  cylBetween(
    new THREE.Vector3(1.32, 4.1, -0.45),
    new THREE.Vector3(1.28, 1.9, -0.45),
    0.018,
    M.metalDark,
    store,
    6
  );
}

/* ---- roof ---- */
{
  const shape = storeFootprintShape(-0.02);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.16, bevelEnabled: false });
  geo.rotateX(-Math.PI / 2);
  const roof = new THREE.Mesh(geo, toon(0xffffff, { map: roofTex }));
  roof.position.y = 5.30;
  roof.castShadow = true;
  roof.receiveShadow = true;
  store.add(roof);
  addOutline(roof, 1.006);

  // parapet
  box(4.95, 0.20, 0.12, M.creamWall, -1.62, 5.55, 0.93, store);
  box(4.95, 0.20, 0.12, M.creamWall, -1.62, 5.55, -4.23, store);
  box(0.12, 0.20, 5.0, M.creamWall, 1.13, 5.55, -1.65, store);
  box(0.12, 0.20, 5.0, M.creamWall, -4.23, 5.55, -1.65, store);

  // rooftop equipment
  box(1.15, 0.55, 0.74, M.whiteMetal, -2.6, 5.70, -2.55, store, { outline: true });
  box(1.22, 0.08, 0.8, M.metalDark, -2.6, 5.99, -2.55, store);
  cyl(0.34, 0.34, 0.78, 16, M.metal, 0.15, 5.78, -3.1, store, { outline: true });
  cyl(0.36, 0.36, 0.06, 16, M.metalDark, 0.15, 6.18, -3.1, store);
  box(0.16, 1.55, 0.16, M.metalDark, -1.15, 6.15, -3.75, store, { outline: true });
  for (let i = 0; i < 5; i++) {
    box(0.75 - i * 0.12, 0.035, 0.035, M.metalDark, -1.15, 6.55 + i * 0.22, -3.75, store, { cast: false });
  }
  // vent pipes
  cyl(0.06, 0.06, 1.0, 8, M.metal, -0.2, 5.92, -1.6, store, { cast: false });
  cyl(0.12, 0.06, 0.1, 8, M.metalDark, -0.2, 6.44, -1.6, store, { cast: false });

  // roof access hatch
  box(0.98, 0.38, 0.78, M.creamShade, -3.55, 5.52, -3.45, store, { outline: true });
  box(0.70, 0.27, 0.035, M.metalDark, -3.55, 5.49, -3.06, store, { cast: false });
  box(0.08, 0.04, 0.04, M.metal, -3.85, 5.45, -3.04, store, { cast: false });

  // little satellite dish
  const dish = new THREE.Group();
  dish.position.set(-0.62, 5.60, -2.25);
  store.add(dish);
  cyl(0.035, 0.045, 0.58, 8, M.metalDark, 0, 0.29, 0, dish, { cast: false });
  const dishFace = new THREE.Mesh(new THREE.SphereGeometry(0.30, 16, 8, 0, Math.PI * 2, 0, Math.PI * 0.26), M.whiteMetal);
  dishFace.scale.set(1, 0.26, 1);
  dishFace.rotation.x = -0.75;
  dishFace.position.set(0.10, 0.58, 0.04);
  dishFace.castShadow = true;
  dish.add(dishFace);
  cylBetween(new THREE.Vector3(0.06, 0.58, 0.04), new THREE.Vector3(0.21, 0.55, 0.17), 0.008, M.metalDark, dish, 4, false);
}

/* ---- drainpipes, meters and small wall clutter ---- */
{
  const pipeA = new THREE.Vector3(1.225, 0.16, -0.12);
  const pipeB = new THREE.Vector3(1.225, 5.32, -0.12);
  cylBetween(pipeA, pipeB, 0.032, M.metalDark, store, 8);
  [0.62, 1.8, 3.2, 4.5].forEach((y) => {
    box(0.09, 0.035, 0.035, M.metalDark, 1.245, y, -0.12, store, { cast: false });
  });
  // elbow and downspout shoe
  cylBetween(new THREE.Vector3(1.225, 0.32, -0.12), new THREE.Vector3(1.38, 0.19, -0.12), 0.032, M.metalDark, store, 8);
  // small meter box
  box(0.12, 0.4, 0.26, M.whiteMetal, 1.235, 1.18, -0.36, store, { outline: true });
  wallPlane(0.18, 0.12, new THREE.MeshBasicMaterial({ color: 0xc6cfca }), 1.298, 1.22, -0.36, Math.PI / 2, store);
  // pipe on the front-left corner
  cylBetween(new THREE.Vector3(-4.23, 0.16, 1.02), new THREE.Vector3(-4.23, 5.31, 1.02), 0.032, M.metalDark, store, 8);
  [1.3, 2.7, 4.2].forEach((y) => {
    box(0.035, 0.035, 0.09, M.metalDark, -4.24, y, 1.035, store, { cast: false });
  });
}

/* ---- warm shop spilling light ---- */
addLight(-2.2, 2.15, 0.1, 0xffd2a0, 19, 7.0, 1.8);
addLight(0.4, 2.0, 0.4, 0xffc58b, 9, 5.0, 1.8);
addLight(-1.3, 2.3, -2.0, 0xffe0b8, 7, 4.8, 1.8);

// soft night haze behind the building, so the silhouette detaches from the void
addGlow(-4.5, 4.0, -10.5, 0x365d7e, 19.0, 0.075);
addGlow(2.4, 1.4, -6.8, 0x7d4e3c, 8.0, 0.055);

/* ============================================================
   Service yard at the rear (visible when orbiting)
   ============================================================ */

{
  const yard = new THREE.Group();
  world.add(yard);

  // concrete service strip behind the shop
  box(5.35, 0.16, 0.82, M.curb, -1.55, 0.08, -4.66, yard, { receive: true });
  // drain channel
  box(5.1, 0.025, 0.09, M.metalDark, -1.62, 0.168, -4.36, yard, { cast: false });

  // service door
  box(1.02, 2.04, 0.07, M.tealDark, -1.86, 1.18, -4.225, yard, { outline: true });
  box(0.84, 1.86, 0.025, M.metalDark, -1.86, 1.17, -4.263, yard, { cast: false });
  box(0.44, 0.55, 0.02, M.glassDark, -1.86, 1.48, -4.278, yard, { cast: false });
  box(0.06, 0.18, 0.05, M.metal, -2.18, 1.04, -4.29, yard, { cast: false });
  // little canopy over the door and security light
  box(1.28, 0.06, 0.42, M.tealWall, -1.86, 2.30, -4.43, yard, { outline: true });
  box(0.18, 0.10, 0.16, M.metalDark, -1.86, 2.17, -4.48, yard);
  const bLight = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 7), M.warmEmissive);
  bLight.position.set(-1.86, 2.10, -4.50);
  yard.add(bLight);
  addGlow(-1.86, 2.10, -4.52, 0xffb46c, 0.9, 0.42, yard);
  addLight(-1.86, 2.0, -4.48, 0xffa967, 6.5, 2.6, 1.8);

  // back window above
  box(0.94, 0.68, 0.05, M.tealDark, -2.98, 4.48, -4.265, yard, { outline: true });
  wallPlane(0.82, 0.54, new THREE.MeshBasicMaterial({ map: windowTex, toneMapped: false }), -2.98, 4.48, -4.30, Math.PI, yard);

  // crates and bags
  [
    [0.55, 0.33, -4.62, 0.48, 0.42, 0.38, 0.0],
    [0.16, 0.27, -4.56, 0.38, 0.30, 0.34, 0.2],
    [0.46, 0.62, -4.66, 0.36, 0.28, 0.34, -0.12]
  ].forEach(([x, y, z, w, h, d, r], i) => {
    const c = box(w, h, d, i === 1 ? M.coral : M.wood, x, y, z, yard, { outline: true });
    c.rotation.y = r;
  });
  for (let i = 0; i < 3; i++) {
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), toon(0x27303a));
    bag.scale.set(1.0, 0.8, 0.9);
    bag.position.set(-3.6 + i * 0.35, 0.30, -4.62 + (i % 2) * 0.14);
    bag.castShadow = true;
    yard.add(bag);
  }
  // rear downpipe and vent
  cylBetween(new THREE.Vector3(0.98, 0.16, -4.28), new THREE.Vector3(0.98, 5.31, -4.28), 0.032, M.metalDark, yard, 8);
  box(0.6, 0.44, 0.25, M.whiteMetal, -0.85, 2.55, -4.25, yard, { outline: true });
  for (let i = 0; i < 4; i++) {
    box(0.48, 0.02, 0.03, M.metalDark, -0.85, 2.42 + i * 0.08, -4.37, yard, { cast: false });
  }
}

/* ============================================================
   Alley
   ============================================================ */

{
  const alley = new THREE.Group();
  world.add(alley);

  // dark stone floor
  groundPlane(0.82, 5.0, toon(0x3d4650), -4.69, 0.166, -1.65, 0, alley);
  // wet stone strips
  for (let i = 0; i < 10; i++) {
    box(0.75, 0.012, 0.06, M.darkConcrete, -4.69, 0.173, -4.0 + i * 0.48, alley, { cast: false });
  }

  // neighbouring boundary wall — a warm old plaster building rather than a black slot
  const neighbourWall = toon(0x988f80);
  const neighbourBase = toon(0x4b4a48);
  box(0.16, 3.4, 5.5, neighbourWall, -5.10, 1.70, -1.75, alley, { outline: true });
  box(0.19, 0.48, 5.52, neighbourBase, -5.095, 0.24, -1.75, alley, { cast: false });
  // horizontal timber band
  box(0.19, 0.08, 5.5, M.wood, -5.09, 1.34, -1.75, alley, { cast: false });
  // shallow tiled cap
  box(0.52, 0.10, 5.62, M.darkConcrete, -4.98, 3.45, -1.75, alley, { outline: true });
  for (let i = 0; i < 6; i++) {
    box(0.47, 0.025, 0.08, M.metalDark, -4.98, 3.53, -4.2 + i * 0.98, alley, { cast: false });
  }
  // warm wall lantern and a little vent
  box(0.24, 0.32, 0.22, M.metalDark, -5.02, 2.05, -1.1, alley);
  const wallLamp = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), M.warmEmissive);
  wallLamp.position.set(-4.90, 2.08, -1.1);
  alley.add(wallLamp);
  addGlow(-4.88, 2.09, -1.1, 0xffb66e, 0.8, 0.30, alley);
  addLight(-4.65, 1.9, -1.1, 0xffa65e, 4.2, 2.2, 1.8);
  // small window high on the neighbour wall
  box(0.05, 0.62, 0.72, M.tealDark, -5.00, 2.62, -3.05, alley);
  wallPlane(0.56, 0.46, new THREE.MeshBasicMaterial({ color: 0xffc47d, toneMapped: false }), -4.97, 2.62, -3.05, Math.PI / 2, alley);
  // jumbled posters on the alley wall
  const alleyPoster = canvasTexture(240, 360, (ctx, w, h) => {
    ctx.fillStyle = '#d9c9aa';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b95045';
    ctx.fillRect(0, 0, w, 54);
    ctx.fillStyle = '#f6e8cf';
    ctx.font = `700 26px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('星町', w / 2, 36);
    ctx.fillStyle = '#2e4e51';
    ctx.font = `600 20px ${JP}`;
    ctx.fillText('あかり展', w / 2, 105);
    ctx.fillText('土曜 18:00', w / 2, 140);
    ctx.fillStyle = '#d1a741';
    ctx.beginPath();
    ctx.arc(w / 2, 225, 48, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#2e4e51';
    ctx.font = `900 22px ${EN}`;
    ctx.fillText('LIGHT', w / 2, 232);
    ctx.textAlign = 'left';
  });
  const ap = wallPlane(0.42, 0.62, new THREE.MeshBasicMaterial({ map: alleyPoster }), -5.008, 2.05, -2.45, Math.PI / 2, alley);
  ap.rotation.z = -0.03;
  // back of alley
  box(0.85, 3.3, 0.16, neighbourWall, -4.68, 1.65, -4.15, alley, { outline: true });
  box(0.86, 0.48, 0.19, neighbourBase, -4.68, 0.24, -4.145, alley, { cast: false });

  // pipes and conduit
  cylBetween(new THREE.Vector3(-5.0, 0.2, 0.78), new THREE.Vector3(-5.0, 3.2, 0.78), 0.035, M.metalDark, alley, 8);
  cylBetween(new THREE.Vector3(-5.0, 2.1, 0.78), new THREE.Vector3(-5.0, 2.1, -4.05), 0.045, M.metalDark, alley, 8);

  // entrance noren
  const norenMat = new THREE.MeshBasicMaterial({ map: norenTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const noren = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.62), norenMat);
  noren.position.set(-4.66, 2.15, 1.02);
  noren.renderOrder = 5;
  alley.add(noren);

  // lantern
  const lantern = new THREE.Group();
  lantern.position.set(-4.67, 2.58, 1.10);
  alley.add(lantern);
  cyl(0.17, 0.17, 0.42, 12, new THREE.MeshBasicMaterial({ color: 0xffb56d, toneMapped: false }), 0, 0, 0, lantern);
  cyl(0.12, 0.16, 0.045, 12, M.tealDark, 0, 0.225, 0, lantern);
  cyl(0.16, 0.12, 0.045, 12, M.tealDark, 0, -0.225, 0, lantern);
  box(0.012, 0.45, 0.012, M.metalDark, 0, 0.45, 0, lantern, { cast: false });
  addGlow(-4.67, 2.58, 1.10, 0xffa35e, 1.15, 0.5, alley);

  // blade sign
  const bs = new THREE.Mesh(new THREE.PlaneGeometry(0.48, 1.42), new THREE.MeshBasicMaterial({ map: alleySignTex, toneMapped: false, side: THREE.DoubleSide }));
  bs.position.set(-4.64, 3.18, 1.04);
  alley.add(bs);
  box(0.11, 1.5, 0.055, M.tealDark, -4.64, 3.18, 1.0, alley, { outline: true });
  addGlow(-4.64, 3.18, 1.10, 0xffb071, 1.2, 0.25, alley);

  // step and potted plant
  box(0.7, 0.07, 0.3, M.curb, -4.68, 0.20, 1.12, alley);
  const pot = cyl(0.17, 0.13, 0.28, 10, M.wood, -4.95, 0.34, 1.08, alley, { outline: true });
  for (let i = 0; i < 4; i++) {
    const leaf = cyl(0.04, 0.08, 0.55, 6, M.green, -4.95 + (i - 1.5) * 0.045, 0.68, 1.08 + (i % 2) * 0.06, alley, { cast: false });
    leaf.rotation.z = (i - 1.5) * 0.25;
  }

  addLight(-4.7, 2.35, 1.0, 0xffa563, 13, 3.4, 1.8);
}

/* ============================================================
   Vending machine
   ============================================================ */

{
  const vm = new THREE.Group();
  vm.position.set(-2.65, 0.16, 1.27);
  world.add(vm);
  INTERACTIVE.vending = vm;

  box(0.84, 1.86, 0.68, M.tealWall, 0, 0.93, 0, vm, { outline: true });
  // top glow trim
  box(0.86, 0.045, 0.70, M.tealDark, 0, 1.87, 0, vm);
  // front lightbox
  const front = wallPlane(0.78, 1.79, new THREE.MeshBasicMaterial({ map: vendingTex, toneMapped: false }), 0, 0.93, 0.345, 0, vm);
  front.renderOrder = 6;
  // side brand
  wallPlane(0.5, 0.25, new THREE.MeshBasicMaterial({ map: vendingLogo, toneMapped: false }), 0.426, 1.2, 0, Math.PI / 2, vm);
  // dispenser base shadow
  box(0.8, 0.09, 0.66, M.metalDark, 0, 0.055, 0.01, vm);
  // little recycling bin
  box(0.3, 0.35, 0.3, M.blue, 0.62, 0.18, 0.22, vm, { outline: true });
  box(0.24, 0.025, 0.24, M.metalDark, 0.62, 0.36, 0.22, vm, { cast: false });

  addGlow(-2.65, 1.15, 1.67, 0xaee9ed, 2.3, 0.34);
  addLight(-2.65, 1.4, 1.72, 0xbdeff2, 12, 3.2, 1.9);
  contactShadow(-2.65, 1.28, 1.6, 1.25, 0.48, 0.171);
}

/* ============================================================
   Trash station + umbrella stand
   ============================================================ */

{
  const binData = [
    { c: M.blue, x: -1.53, label: 'かん' },
    { c: M.green, x: -1.17, label: 'ペット' },
    { c: M.coral, x: -0.81, label: 'もえる' }
  ];
  binData.forEach((b) => {
    box(0.31, 0.62, 0.34, b.c, b.x, 0.47, 1.28, world, { outline: true });
    box(0.34, 0.06, 0.37, M.metalDark, b.x, 0.80, 1.28, world);
    box(0.13, 0.06, 0.13, M.black, b.x, 0.835, 1.28, world, { cast: false });
    // tiny label
    const labelTex = canvasTexture(128, 128, (ctx, w, h) => {
      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#f5efe0';
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, 44, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e3a3f';
      ctx.font = `700 30px ${JP}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(b.label, w / 2, h / 2 + 2);
      ctx.textAlign = 'left';
    });
    wallPlane(0.20, 0.20, new THREE.MeshBasicMaterial({ map: labelTex, transparent: true }), b.x, 0.55, 1.456, 0, world);
  });
  contactShadow(-1.17, 1.3, 1.3, 0.8, 0.28, 0.171);

  // umbrella stand by the door
  const us = new THREE.Group();
  us.position.set(0.08, 0.16, 1.11);
  world.add(us);
  INTERACTIVE.umbrellaStand = us;
  cyl(0.21, 0.18, 0.48, 14, M.metalDark, 0, 0.24, 0, us, { outline: true });
  cyl(0.205, 0.205, 0.04, 14, M.metal, 0, 0.48, 0, us);
  const umbCols = [0xd6534b, 0x2b4f5d, 0xd8d2c0];
  umbCols.forEach((c, i) => {
    const a = i * 2.1;
    const x = Math.cos(a) * 0.09;
    const z = Math.sin(a) * 0.09;
    cylBetween(new THREE.Vector3(x, 0.2, z), new THREE.Vector3(x * 1.4, 1.05, z * 1.4), 0.012, M.metalDark, us, 6);
    const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.19, 0.42, 10, 1, true), toon(c));
    canopy.position.set(x * 1.5, 0.97, z * 1.5);
    canopy.rotation.z = 0.18;
    canopy.castShadow = true;
    us.add(canopy);
    cyl(0.012, 0.012, 0.12, 5, M.metalDark, x * 1.5, 1.2, z * 1.5, us, { cast: false });
  });
  contactShadow(0.08, 1.11, 0.7, 0.7, 0.22, 0.171);
}

/* ============================================================
   Bicycle
   ============================================================ */

function makeBicycle(x, z, rotY = 0) {
  const bike = new THREE.Group();
  bike.position.set(x, 0.16, z);
  bike.rotation.y = rotY;
  world.add(bike);

  const wheelGeo = new THREE.TorusGeometry(0.32, 0.022, 6, 20);
  const wheels = [];
  [-0.52, 0.52].forEach((zz) => {
    const w = new THREE.Mesh(wheelGeo, M.rubber);
    w.rotation.y = Math.PI / 2;
    w.position.set(0, 0.34, zz);
    w.castShadow = true;
    bike.add(w);
    wheels.push(w);
    // hub
    cyl(0.045, 0.045, 0.06, 8, M.metal, 0, 0.34, zz, bike, { cast: false }).rotation.z = Math.PI / 2;
    // spokes
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2;
      const p1 = new THREE.Vector3(0.03, 0.34 + Math.cos(a) * 0.06, zz + Math.sin(a) * 0.06);
      const p2 = new THREE.Vector3(0, 0.34 + Math.cos(a) * 0.29, zz + Math.sin(a) * 0.29);
      cylBetween(p1, p2, 0.0045, M.metal, bike, 4, false);
    }
  });

  // frame
  const rear = new THREE.Vector3(0, 0.34, -0.52);
  const front = new THREE.Vector3(0, 0.34, 0.52);
  const crank = new THREE.Vector3(0, 0.37, -0.03);
  const seat = new THREE.Vector3(0, 0.79, -0.22);
  const head = new THREE.Vector3(0, 0.83, 0.36);
  const frameMat = toon(0x315c63);
  cylBetween(rear, crank, 0.022, frameMat, bike, 7);
  cylBetween(crank, seat, 0.024, frameMat, bike, 7);
  cylBetween(seat, head, 0.024, frameMat, bike, 7);
  cylBetween(head, crank, 0.022, frameMat, bike, 7);
  cylBetween(seat, rear, 0.017, frameMat, bike, 6);
  cylBetween(head, front, 0.019, M.metalDark, bike, 6);

  // handlebars
  cylBetween(new THREE.Vector3(0, 0.85, 0.38), new THREE.Vector3(0, 0.99, 0.32), 0.018, M.metal, bike, 6);
  cylBetween(new THREE.Vector3(-0.17, 0.99, 0.32), new THREE.Vector3(0.17, 0.99, 0.32), 0.017, M.metalDark, bike, 6);
  // seat
  box(0.12, 0.06, 0.26, M.rubber, 0, 0.84, -0.24, bike, { outline: true });
  // rear rack
  box(0.22, 0.03, 0.4, M.metalDark, 0, 0.66, -0.52, bike);
  // basket
  const basket = new THREE.Group();
  basket.position.set(0, 0.76, 0.55);
  bike.add(basket);
  box(0.36, 0.25, 0.30, toon(0x8c9b9c), 0, 0, 0, basket, { outline: true });
  for (let i = 0; i < 4; i++) {
    box(0.36, 0.015, 0.015, M.metalDark, 0, -0.08 + i * 0.055, 0.155, basket, { cast: false });
  }
  // umbrella in basket
  cylBetween(new THREE.Vector3(-0.08, -0.14, 0), new THREE.Vector3(-0.08, 0.52, -0.03), 0.011, M.metalDark, basket, 5);
  const ub = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 9, 1, true), toon(0xe6dcc4));
  ub.position.set(-0.08, 0.42, -0.03);
  ub.rotation.z = 0.17;
  basket.add(ub);

  contactShadow(x, z, 1.6, 0.7, 0.2, 0.171);
  return bike;
}

const bike = makeBicycle(1.34, -2.52, 0.05);

/* ============================================================
   Bulletin board, AC, poster + small details on side wall
   ============================================================ */

{
  // bulletin board
  const bb = new THREE.Group();
  bb.position.set(1.20, 0.16, -3.66);
  bb.rotation.y = Math.PI / 2;
  world.add(bb);
  box(1.34, 0.92, 0.08, M.wood, 0, 1.48, 0, bb, { outline: true });
  wallPlane(1.2, 0.78, new THREE.MeshBasicMaterial({ map: bulletinTex }), 0, 1.48, 0.045, 0, bb);
  box(1.46, 0.07, 0.20, M.tealDark, 0, 1.98, 0.02, bb);
  // little roof brackets
  box(0.05, 0.35, 0.12, M.metalDark, -0.60, 1.82, 0.06, bb);
  box(0.05, 0.35, 0.12, M.metalDark, 0.60, 1.82, 0.06, bb);

  // ground AC unit
  const ac = new THREE.Group();
  ac.position.set(1.34, 0.16, -3.9);
  ac.rotation.y = Math.PI / 2;
  world.add(ac);
  box(0.72, 0.52, 0.34, M.whiteMetal, 0, 0.30, 0, ac, { outline: true });
  const fan = canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d5dcdd';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#7d8a8f';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 86, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      ctx.beginPath();
      ctx.moveTo(w / 2, h / 2);
      ctx.lineTo(w / 2 + Math.cos(a) * 80, h / 2 + Math.sin(a) * 80);
      ctx.stroke();
    }
    ctx.fillStyle = '#9ca7aa';
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 18, 0, Math.PI * 2);
    ctx.fill();
  });
  wallPlane(0.48, 0.36, new THREE.MeshBasicMaterial({ map: fan }), 0, 0.30, 0.176, 0, ac);
  cylBetween(new THREE.Vector3(0.25, 0.05, 0.05), new THREE.Vector3(0.55, 0.05, 0.35), 0.02, M.metalDark, ac, 6);

  // standing sign near bicycle
  const sign = new THREE.Group();
  sign.position.set(1.53, 0.16, -2.2);
  sign.rotation.y = 0.66;
  world.add(sign);
  box(0.66, 0.92, 0.06, M.tealDark, 0, 0.76, 0, sign, { outline: true });
  const dailyTex = canvasTexture(320, 440, (ctx, w, h) => {
    ctx.fillStyle = '#f0e5cd';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#2c4d53';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, w - 20, h - 20);
    ctx.fillStyle = '#2c4d53';
    ctx.textAlign = 'center';
    ctx.font = `700 42px ${JP}`;
    ctx.fillText('本日のおすすめ', w / 2, 78);
    ctx.fillStyle = '#c75a4c';
    ctx.font = `900 92px ${JP}`;
    ctx.fillText('おでん', w / 2, 198);
    ctx.fillStyle = '#2c4d53';
    ctx.font = `600 28px ${JP}`;
    ctx.fillText('だいこん 90円', w / 2, 266);
    ctx.fillText('たまご 80円', w / 2, 312);
    ctx.fillStyle = '#c75a4c';
    ctx.beginPath();
    ctx.arc(w / 2, 384, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff6e0';
    ctx.font = `700 22px ${JP}`;
    ctx.fillText('24H', w / 2, 392);
    ctx.textAlign = 'left';
  });
  wallPlane(0.56, 0.8, new THREE.MeshBasicMaterial({ map: dailyTex }), 0, 0.76, 0.036, 0, sign);
  box(0.04, 0.24, 0.3, M.metalDark, -0.28, 0.06, 0.0, sign);
  box(0.04, 0.24, 0.3, M.metalDark, 0.28, 0.06, 0.0, sign);
}

/* ============================================================
   Starter plants and doorway bits
   ============================================================ */

function makePlantPot(x, z, s = 1) {
  const g = new THREE.Group();
  g.position.set(x, 0.16, z);
  world.add(g);
  cyl(0.17 * s, 0.13 * s, 0.28 * s, 9, M.coral, 0, 0.14 * s, 0, g, { outline: true });
  cyl(0.16 * s, 0.16 * s, 0.025, 9, M.wood, 0, 0.285 * s, 0, g, { cast: false });
  for (let i = 0; i < 6; i++) {
    const leaf = cyl(0.035 * s, 0.075 * s, 0.48 * s, 6, M.green, (i - 2.5) * 0.055 * s, 0.48 * s, (i % 2) * 0.07 * s, g, { cast: false });
    leaf.rotation.z = (i - 2.5) * 0.26;
  }
  return g;
}

makePlantPot(-4.0, 1.2, 1.1);
makePlantPot(0.28, 1.25, 0.85);
makePlantPot(1.5, -4.0, 1.0);

/* ============================================================
   Street lamp
   ============================================================ */

{
  const lamp = new THREE.Group();
  world.add(lamp);
  const bx = -4.38;
  const bz = 2.05;
  cyl(0.085, 0.125, 4.55, 12, M.metalDark, bx, 2.275 + 0.16, bz, lamp, { outline: true });
  cyl(0.23, 0.29, 0.14, 12, M.metalDark, bx, 0.23, bz, lamp);
  // curved arm toward the road
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(bx, 4.54, bz),
    new THREE.Vector3(bx + 0.14, 5.30, bz + 0.14),
    new THREE.Vector3(bx + 1.02, 5.12, bz + 1.02)
  );
  const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.042, 7, false), M.metalDark);
  arm.castShadow = true;
  lamp.add(arm);
  // lamp head
  const head = new THREE.Group();
  head.position.set(bx + 1.0, 5.03, bz + 1.0);
  lamp.add(head);
  cyl(0.12, 0.27, 0.17, 12, M.metalDark, 0, 0.10, 0, head);
  cyl(0.08, 0.09, 0.08, 12, M.metalDark, 0, 0.21, 0, head);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.145, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffdcaa, toneMapped: false }));
  bulb.scale.set(1, 0.62, 1);
  bulb.position.y = 0.015;
  head.add(bulb);
  const underside = new THREE.Mesh(new THREE.CircleGeometry(0.18, 20), new THREE.MeshBasicMaterial({
    color: 0xffe4b6,
    side: THREE.DoubleSide,
    toneMapped: false
  }));
  underside.rotation.x = Math.PI / 2;
  underside.position.y = -0.01;
  head.add(underside);
  addGlow(bx + 1.0, 5.03, bz + 1.0, 0xffd39a, 1.9, 0.52, lamp);
  addGlow(bx + 1.0, 5.03, bz + 1.0, 0xfff3cf, 0.6, 0.66, lamp);

  // soft volumetric cone with a vertical falloff
  const coneMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: { glowColor: { value: new THREE.Color(0xffca88) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `varying vec2 vUv; uniform vec3 glowColor; void main(){ float a=pow(clamp(vUv.y,0.0,1.0),2.3)*0.075; gl_FragColor=vec4(glowColor,a); }`
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.75, 24, 1, true), coneMat);
  cone.position.set(bx + 1.0, 2.65, bz + 1.0);
  lamp.add(cone);

  addLight(bx + 1.0, 4.88, bz + 1.0, 0xffcf94, 34, 7.8, 1.8);

}

/* ============================================================
   Utility pole and wires
   ============================================================ */

{
  const pole = new THREE.Group();
  pole.position.set(2.13, 0.16, -3.58);
  world.add(pole);
  cyl(0.10, 0.17, 7.1, 12, M.concrete, 0, 3.55, 0, pole, { outline: true });
  cyl(0.27, 0.30, 0.36, 12, M.darkConcrete, 0, 0.18, 0, pole);
  // bands
  [1.4, 2.5, 3.8, 5.1].forEach((y) => cyl(0.155, 0.155, 0.035, 12, M.metalDark, 0, y, 0, pole, { cast: false }));

  // crossarms
  const arm1 = box(1.45, 0.075, 0.075, M.metalDark, 0, 6.34, 0, pole, { outline: true });
  arm1.rotation.y = 0.3;
  const arm2 = box(1.2, 0.07, 0.07, M.metalDark, 0, 6.66, 0, pole, { outline: true });
  arm2.rotation.y = -0.65;

  // insulators
  [
    [-0.58, 6.43, 0],
    [0.58, 6.43, 0],
    [-0.45, 6.76, 0],
    [0.45, 6.76, 0]
  ].forEach(([x, y, z]) => {
    cyl(0.045, 0.07, 0.12, 8, M.whiteMetal, x, y, z, pole, { cast: false });
  });

  // transformer
  cyl(0.19, 0.19, 0.62, 12, M.metal, 0.32, 5.5, 0, pole, { outline: true });
  cyl(0.22, 0.22, 0.05, 12, M.metalDark, 0.32, 5.83, 0, pole);
  box(0.55, 0.06, 0.1, M.metalDark, 0.24, 5.9, 0, pole, { cast: false });
  // small sign on pole
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 0.20), new THREE.MeshBasicMaterial({ map: streetSignTex }));
  plate.position.set(0.0, 3.48, 0.13);
  plate.rotation.y = 0.8;
  pole.add(plate);
  const arrow = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.21), new THREE.MeshBasicMaterial({ map: oneWayTex }));
  arrow.position.set(0.0, 3.19, 0.13);
  arrow.rotation.y = 0.8;
  pole.add(arrow);

  // poster
  const worn = canvasTexture(256, 320, (ctx, w, h) => {
    ctx.fillStyle = '#d8cdb6';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#b9574e';
    ctx.fillRect(0, 0, w, 64);
    ctx.fillStyle = '#f4ead5';
    ctx.font = `700 30px ${JP}`;
    ctx.textAlign = 'center';
    ctx.fillText('星町祭', w / 2, 42);
    ctx.fillStyle = '#2d4d51';
    ctx.font = `600 20px ${JP}`;
    ctx.fillText('今週土曜日', w / 2, 116);
    ctx.fillText('夕方5時から', w / 2, 150);
    ctx.beginPath();
    ctx.arc(w / 2, 232, 46, 0, Math.PI * 2);
    ctx.fillStyle = '#e1b54d';
    ctx.fill();
    ctx.fillStyle = '#2d4d51';
    ctx.font = `900 25px ${EN}`;
    ctx.fillText('FESTA', w / 2, 241);
    ctx.textAlign = 'left';
  });
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.56), new THREE.MeshBasicMaterial({ map: worn }));
  poster.position.set(0.06, 1.55, 0.13);
  poster.rotation.y = 0.1;
  poster.rotation.z = -0.03;
  pole.add(poster);

  // traffic mirror
  const mirrorGroup = new THREE.Group();
  mirrorGroup.position.set(2.13, 3.05, -3.58);
  mirrorGroup.rotation.y = 0.55;
  world.add(mirrorGroup);
  box(0.5, 0.06, 0.06, M.metalDark, -0.22, 0, 0, mirrorGroup, { cast: false });
  const rim = cyl(0.32, 0.32, 0.1, 20, toon(0xd06b3f), -0.52, 0, 0, mirrorGroup, { outline: true });
  rim.rotation.x = Math.PI / 2;
  const mirror = new THREE.Mesh(new THREE.CircleGeometry(0.27, 24), new THREE.MeshPhysicalMaterial({
    color: 0x8da5b4,
    roughness: 0.08,
    metalness: 0.82
  }));
  mirror.position.set(-0.52, 0, 0.061);
  mirrorGroup.add(mirror);
  addGlow(-0.52, 0, 0.08, 0x8fb9d2, 0.8, 0.14, mirrorGroup);

  // wires
  const wireMat = new THREE.MeshBasicMaterial({ color: 0x090d14 });
  const wire = (a, b, sag, radius = 0.014) => {
    const mid = new THREE.Vector3((a.x + b.x) / 2, Math.min(a.y, b.y) - sag, (a.z + b.z) / 2);
    const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 42, radius, 5, false), wireMat);
    world.add(mesh);
    return mesh;
  };
  const top = new THREE.Vector3(2.13, 6.82, -3.58);
  wire(top, new THREE.Vector3(-5.2, 6.35, 1.15), 0.6);
  wire(new THREE.Vector3(top.x - 0.12, top.y - 0.28, top.z), new THREE.Vector3(-5.2, 6.10, 1.30), 0.55);
  wire(new THREE.Vector3(top.x + 0.1, top.y - 0.1, top.z + 0.1), new THREE.Vector3(-5.2, 6.48, 0.95), 0.65);
  wire(new THREE.Vector3(2.13, 6.34, -3.35), new THREE.Vector3(5.2, 6.65, -0.25), 0.4);
  wire(new THREE.Vector3(2.13, 6.62, -3.35), new THREE.Vector3(5.2, 6.9, -0.4), 0.36);
  wire(new THREE.Vector3(2.13, 6.1, -3.58), new THREE.Vector3(5.2, 5.6, -5.15), 0.5);
  wire(new THREE.Vector3(2.13, 5.9, -3.58), new THREE.Vector3(0.75, 5.46, -3.45), 0.18, 0.01);

  contactShadow(2.13, -3.58, 0.8, 0.8, 0.35, 0.171);
}

/* ============================================================
   Guardrail
   ============================================================ */

function guardrail(x1, z1, x2, z2) {
  const a = new THREE.Vector3(x1, 0.16, z1);
  const b = new THREE.Vector3(x2, 0.16, z2);
  const len = a.distanceTo(b);
  const n = Math.max(2, Math.round(len / 1.15));
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    cyl(0.038, 0.045, 0.63, 8, M.whiteMetal, x, 0.315, z, world, { outline: true });
    cyl(0.07, 0.07, 0.035, 8, M.metal, x, 0.63, z, world, { cast: false });
  }
  const angle = Math.atan2(-(z2 - z1), x2 - x1);
  [0.56, 0.36].forEach((y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.055), M.whiteMetal);
    m.position.set((x1 + x2) / 2, y + 0.16, (z1 + z2) / 2);
    m.rotation.y = angle;
    m.castShadow = true;
    world.add(m);
  });
  // little reflective bands
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const x = x1 + (x2 - x1) * t;
    const z = z1 + (z2 - z1) * t;
    const band = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.055), new THREE.MeshBasicMaterial({ color: 0xe5b955 }));
    band.rotation.y = angle + Math.PI / 2;
    band.position.set(x, 0.72, z);
    world.add(band);
  }
}

guardrail(-4.65, 2.33, -1.2, 2.33);
guardrail(2.33, -1.35, 2.33, -4.55);

/* ============================================================
   Delivery kei van
   ============================================================ */

{
  const van = new THREE.Group();
  van.position.set(-3.55, 0.03, 3.55);
  van.rotation.y = 0.02;
  world.add(van);
  const bodyMat = toon(0xe9e4d7);
  const darkMat = M.tealDark;

  // wheels
  [-0.63, 0.63].forEach((x) => {
    [-0.53, 0.53].forEach((z) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.16, 14), M.rubber);
      w.rotation.x = Math.PI / 2;
      w.position.set(x, 0.22, z);
      w.castShadow = true;
      van.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.17, 10), M.metal);
      hub.rotation.x = Math.PI / 2;
      hub.position.set(x, 0.22, z);
      van.add(hub);
    });
  });

  box(1.9, 0.52, 1.06, bodyMat, 0, 0.58, 0, van, { outline: true });
  box(1.78, 0.72, 1.02, bodyMat, -0.04, 1.08, 0, van, { outline: true });
  box(1.8, 0.09, 1.06, bodyMat, -0.02, 1.46, 0, van);
  // windows
  wallPlane(0.74, 0.54, M.glassDark, 0.60, 1.10, 0.516, 0, van);
  wallPlane(0.74, 0.54, M.glassDark, -0.34, 1.10, 0.516, 0, van);
  wallPlane(0.83, 0.47, M.glassDark, 0.43, 1.10, 0.516, 0.0, van).position.x = 0.25;
  // windshield
  wallPlane(0.94, 0.46, M.glassDark, 0.905, 1.16, 0, Math.PI / 2, van);
  // side logo
  wallPlane(0.82, 0.28, new THREE.MeshBasicMaterial({ map: carSideTex, transparent: true }), 0.03, 0.63, 0.535, 0, van);
  // driver's side glass and door details
  wallPlane(0.52, 0.40, M.glassDark, 0.55, 1.14, 0.536, 0, van);
  wallPlane(0.33, 0.40, M.glassDark, -0.25, 1.14, 0.536, 0, van);
  box(0.54, 0.035, 0.015, M.metalDark, 0.55, 1.36, 0.544, van, { cast: false });
  box(0.54, 0.035, 0.015, M.metalDark, 0.55, 0.93, 0.544, van, { cast: false });
  box(0.035, 0.46, 0.015, M.metalDark, 0.29, 1.14, 0.544, van, { cast: false });
  box(0.035, 0.72, 0.015, M.metalDark, 0.88, 1.06, 0.544, van, { cast: false });
  // sliding door seam and handle
  box(0.018, 0.64, 0.012, M.metalDark, -0.20, 0.95, 0.537, van, { cast: false });
  box(0.16, 0.035, 0.04, M.metal, 0.32, 0.86, 0.55, van, { cast: false });
  // mirror and roof beacon
  box(0.07, 0.11, 0.18, M.rubber, 0.89, 1.03, 0.58, van, { outline: true });
  box(0.035, 0.035, 0.16, M.metalDark, 0.88, 1.03, 0.54, van, { cast: false });
  cyl(0.065, 0.075, 0.10, 10, toon(0xd9774d), -0.25, 1.56, 0.17, van);
  addGlow(-0.25, 1.60, 0.17, 0xff985c, 0.5, 0.34, van);
  // bumpers, lights
  box(1.92, 0.12, 1.09, M.metalDark, 0, 0.34, 0, van);
  box(0.04, 0.18, 0.24, new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }), 0.955, 0.72, 0.32, van);
  box(0.04, 0.18, 0.24, new THREE.MeshBasicMaterial({ color: 0xffe0a0, toneMapped: false }), 0.955, 0.72, -0.32, van);
  box(0.04, 0.14, 0.20, new THREE.MeshBasicMaterial({ color: 0xff5f4d, toneMapped: false }), -0.955, 0.72, 0.33, van);
  box(0.04, 0.14, 0.20, new THREE.MeshBasicMaterial({ color: 0xff5f4d, toneMapped: false }), -0.955, 0.72, -0.33, van);
  addGlow(-0.98, 0.72, 0.4, 0xff5b49, 0.55, 0.42, van);
  addGlow(-0.98, 0.72, -0.4, 0xff5b49, 0.55, 0.42, van);
  // roof rack
  box(1.3, 0.04, 0.7, M.metalDark, -0.03, 1.53, 0, van);
  box(1.3, 0.06, 0.04, M.metalDark, -0.03, 1.58, 0.3, van);
  box(1.3, 0.06, 0.04, M.metalDark, -0.03, 1.58, -0.3, van);
  contactShadow(-3.55, 3.55, 2.5, 1.6, 0.55, 0.035);
}

/* ============================================================
   Parked compact car in the P bay
   ============================================================ */

{
  const car = new THREE.Group();
  car.position.set(4.08, 0.025, -0.44);
  world.add(car);
  const shell = toon(0xc9d2cc);
  const shellDark = toon(0x93a39e);

  // wheels
  [-0.47, 0.47].forEach((x) => {
    [-0.58, 0.58].forEach((z) => {
      const w = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.13, 14), M.rubber);
      w.rotation.z = Math.PI / 2;
      w.position.set(x, 0.19, z);
      w.castShadow = true;
      car.add(w);
      const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.135, 10), M.metal);
      hub.rotation.z = Math.PI / 2;
      hub.position.set(x, 0.19, z);
      car.add(hub);
    });
  });

  box(1.02, 0.38, 1.72, shell, 0, 0.43, 0.02, car, { outline: true });
  box(0.92, 0.46, 1.02, shell, 0, 0.78, -0.08, car, { outline: true });
  box(0.94, 0.05, 1.04, shellDark, 0, 1.015, -0.08, car);
  // side windows
  wallPlane(0.82, 0.31, M.glassDark, 0.471, 0.81, -0.08, Math.PI / 2, car);
  wallPlane(0.82, 0.31, M.glassDark, -0.471, 0.81, -0.08, -Math.PI / 2, car);
  // rear glass and windshield, slightly proud of the cabin shell
  wallPlane(0.76, 0.30, M.glassDark, 0, 0.82, 0.437, 0, car);
  wallPlane(0.76, 0.30, M.glassDark, 0, 0.82, -0.597, Math.PI, car);
  // little stripe and rear lights
  box(1.03, 0.055, 1.72, toon(0x416f72), 0, 0.51, 0.02, car, { cast: false });
  box(0.20, 0.12, 0.035, new THREE.MeshBasicMaterial({ color: 0xff5e4e, toneMapped: false }), -0.32, 0.47, 0.895, car, { cast: false });
  box(0.20, 0.12, 0.035, new THREE.MeshBasicMaterial({ color: 0xff5e4e, toneMapped: false }), 0.32, 0.47, 0.895, car, { cast: false });
  addGlow(-0.32, 0.47, 0.93, 0xff5b49, 0.45, 0.32, car);
  addGlow(0.32, 0.47, 0.93, 0xff5b49, 0.45, 0.32, car);
  // bumper + plate
  box(1.04, 0.10, 0.05, M.metalDark, 0, 0.30, 0.88, car, { cast: false });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.09), new THREE.MeshBasicMaterial({ color: 0xe5e9de }));
  plate.position.set(0, 0.42, 0.902);
  car.add(plate);
  // antenna
  cylBetween(new THREE.Vector3(0.28, 1.03, -0.35), new THREE.Vector3(0.24, 1.40, -0.42), 0.008, M.metalDark, car, 4, false);
  contactShadow(4.08, -0.44, 1.9, 2.4, 0.42, 0.038);
}

// a single traffic cone by the parking bay
{
  const cone = new THREE.Group();
  cone.position.set(3.12, 0.04, 1.52);
  world.add(cone);
  box(0.3, 0.035, 0.3, M.rubber, 0, 0.017, 0, cone);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.145, 0.38, 12), toon(0xd96a45));
  body.position.y = 0.21;
  body.castShadow = true;
  cone.add(body);
  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.112, 0.075, 12), new THREE.MeshBasicMaterial({ color: 0xf2e4c8, toneMapped: false }));
  stripe.position.y = 0.24;
  cone.add(stripe);
  contactShadow(3.12, 1.52, 0.42, 0.42, 0.2, 0.039);
}

/* ============================================================
   The tiny cat under the vending machine
   ============================================================ */

const cat = new THREE.Group();
{
  cat.position.set(-3.42, 0.16, 1.46);
  cat.rotation.y = -0.28;
  world.add(cat);
  const fur = toon(0x252b39);
  const white = toon(0xd9d5c8);
  // body
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), fur);
  body.scale.set(1, 1.18, 0.82);
  body.position.y = 0.15;
  body.castShadow = true;
  cat.add(body);
  // chest
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.105, 8, 7), white);
  chest.scale.set(0.78, 1.0, 0.50);
  chest.position.set(0, 0.17, 0.09);
  cat.add(chest);
  // head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 10, 8), fur);
  head.position.set(0, 0.36, 0.035);
  head.castShadow = true;
  cat.add(head);
  // ears
  [-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.11, 4), fur);
    ear.position.set(s * 0.075, 0.455, 0.03);
    ear.rotation.z = s * -0.2;
    cat.add(ear);
  });
  // eyes
  [-1, 1].forEach((s) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), new THREE.MeshBasicMaterial({ color: 0xf6c96b, toneMapped: false }));
    eye.position.set(s * 0.045, 0.375, 0.14);
    cat.add(eye);
  });
  // tail
  const tailCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.10, 0.15, -0.09),
    new THREE.Vector3(0.24, 0.13, -0.17),
    new THREE.Vector3(0.31, 0.21, -0.11),
    new THREE.Vector3(0.30, 0.28, -0.01)
  ]);
  const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 0.018, 5, false), fur);
  tail.castShadow = true;
  cat.add(tail);
  // paws
  [-1, 1].forEach((s) => {
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.042, 7, 5), white);
    paw.scale.set(1, 0.55, 1.3);
    paw.position.set(s * 0.07, 0.03, 0.11);
    cat.add(paw);
  });
  contactShadow(-3.42, 1.46, 0.5, 0.4, 0.28, 0.171);
}

/* ============================================================
   Wet puddles and reflection spills
   ============================================================ */

function addPuddle(x, z, w, d, rot = 0, opacity = 0.32, y = 0.033) {
  const mat = new THREE.MeshBasicMaterial({
    color: 0x314b68,
    alphaMap: puddleTex,
    transparent: true,
    opacity,
    depthWrite: false
  });
  const p = groundPlane(w, d, mat, x, y, z, rot);
  p.renderOrder = 3;
  return p;
}

function addReflection(color, x, z, w, d, rot = 0, opacity = 0.22, y = 0.036) {
  const mat = new THREE.MeshBasicMaterial({
    map: reflectionTex,
    color,
    transparent: true,
    opacity,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const p = groundPlane(w, d, mat, x, y, z, rot);
  p.renderOrder = 5;
  return p;
}

addPuddle(3.75, 1.6, 1.15, 0.85, 0.3, 0.30, 0.033);
addPuddle(2.82, 2.75, 0.95, 1.35, -0.18, 0.30, 0.033);
addPuddle(-1.9, 2.0, 1.5, 0.6, 0.05, 0.22, 0.168);
addPuddle(-0.2, 3.15, 1.5, 0.8, -0.12, 0.26, 0.033);
addPuddle(1.85, -1.45, 0.58, 1.55, 0.12, 0.26, 0.168);
addPuddle(-2.75, 1.75, 0.8, 0.5, 0.25, 0.25, 0.168);
addPuddle(4.0, -2.25, 0.9, 0.65, 0.1, 0.25, 0.033);
addPuddle(0.84, 1.45, 1.35, 0.75, 0.15, 0.23, 0.169);

// coloured reflection streaks under lights
addReflection(0xffb06d, -2.7, 1.63, 1.15, 1.55, 0.0, 0.34, 0.169);
addReflection(0x9fe8ec, -2.5, 1.62, 1.3, 1.75, 0.05, 0.30, 0.170);
addReflection(0xffd9a5, -1.9, 1.72, 3.4, 1.5, 0.0, 0.20, 0.169);
addReflection(0xffa85c, 2.24, 1.9, 1.2, 2.4, 0.8, 0.24, 0.169);
addReflection(0xffc88b, 1.6, -2.0, 0.95, 3.2, 1.52, 0.18, 0.170);
addReflection(0xff6880, -4.45, 1.15, 0.55, 1.4, 0.0, 0.24, 0.169);
addReflection(0x89d8df, -2.65, 1.88, 1.0, 1.25, 0.0, 0.22, 0.170);
addReflection(0x8be4e1, -2.02, 1.22, 3.6, 0.85, 0.0, 0.11, 0.169);

// extra glossy ribbons to read as rain-slicked asphalt
{
  const sheenMat = new THREE.MeshBasicMaterial({
    color: 0x89b2c9,
    transparent: true,
    opacity: 0.065,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  [
    [3.4, 2.4, 1.1, 3.3, 0.55],
    [-3.7, 3.7, 1.6, 0.4, -0.03],
    [2.7, -1.4, 0.5, 3.2, 1.55]
  ].forEach(([x, z, w, d, r]) => {
    const m = groundPlane(w, d, sheenMat, x, 0.043, z, r);
    m.renderOrder = 4;
  });
}

/* ============================================================
   Rain
   ============================================================ */

const rainGroup = new THREE.Group();
scene.add(rainGroup);

const RAIN_COUNT = 1050;
const rainPositions = new Float32Array(RAIN_COUNT * 2 * 3);
const rainColors = new Float32Array(RAIN_COUNT * 2 * 3);
const rainSpeeds = new Float32Array(RAIN_COUNT);
const rainData = [];

{
  const rand = mulberry32(7361);
  for (let i = 0; i < RAIN_COUNT; i++) {
    const x = (rand() - 0.5) * 13.5;
    const y = rand() * 10.5 + 0.5;
    const z = (rand() - 0.5) * 13.5;
    const len = 0.15 + rand() * 0.38;
    rainData.push({ x, y, z, len, speed: 7 + rand() * 5.5 });
    rainSpeeds[i] = 7 + rand() * 5.5;
    const k = i * 6;
    rainPositions[k] = x;
    rainPositions[k + 1] = y;
    rainPositions[k + 2] = z;
    rainPositions[k + 3] = x + 0.025;
    rainPositions[k + 4] = y - len;
    rainPositions[k + 5] = z + 0.01;
    const b = 0.28 + rand() * 0.72;
    rainColors[k] = 0.56 * b;
    rainColors[k + 1] = 0.72 * b;
    rainColors[k + 2] = 0.95 * b;
    rainColors[k + 3] = 0.15 * b;
    rainColors[k + 4] = 0.21 * b;
    rainColors[k + 5] = 0.32 * b;
  }
}
const rainGeo = new THREE.BufferGeometry();
rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
rainGeo.setAttribute('color', new THREE.BufferAttribute(rainColors, 3));
const rainMat = new THREE.LineBasicMaterial({
  color: 0xffffff,
  vertexColors: true,
  transparent: true,
  opacity: 0.32,
  blending: THREE.AdditiveBlending,
  depthWrite: false
});
const rain = new THREE.LineSegments(rainGeo, rainMat);
rain.frustumCulled = false;
rainGroup.add(rain);

// near-lamp bright rain
{
  const n = 160;
  const p = new Float32Array(n * 6);
  const rand = mulberry32(112);
  for (let i = 0; i < n; i++) {
    const x = -3.35 + (rand() - 0.5) * 5.0;
    const z = 3.0 + (rand() - 0.5) * 4.2;
    const y = rand() * 6.0;
    const len = 0.24 + rand() * 0.4;
    const k = i * 6;
    p[k] = x; p[k + 1] = y; p[k + 2] = z;
    p[k + 3] = x + 0.02; p[k + 4] = y - len; p[k + 5] = z;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.LineBasicMaterial({
    color: 0xffe2bb,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  const near = new THREE.LineSegments(g, m);
  near.frustumCulled = false;
  rainGroup.add(near);
  near.userData.dynamic = true;
}

// mist points
{
  const n = 280;
  const p = new Float32Array(n * 3);
  const rand = mulberry32(618);
  for (let i = 0; i < n; i++) {
    p[i * 3] = (rand() - 0.5) * 12;
    p[i * 3 + 1] = rand() * 3.3;
    p[i * 3 + 2] = (rand() - 0.5) * 12;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const m = new THREE.PointsMaterial({
    color: 0x9ab8d8,
    size: 0.035,
    transparent: true,
    opacity: 0.22,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  rainGroup.add(new THREE.Points(g, m));
}

/* ---- rain ripples ---- */
const ripples = [];
{
  const rand = mulberry32(4471);
  const matBase = new THREE.MeshBasicMaterial({
    map: rippleTex,
    color: 0xc3e2f2,
    transparent: true,
    opacity: 0.5,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  for (let i = 0; i < 34; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), matBase.clone());
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 6;
    m.position.set((rand() - 0.5) * 9, 0.05, (rand() - 0.5) * 9);
    m.userData.life = rand();
    m.userData.rate = 0.38 + rand() * 0.5;
    m.userData.max = 1.1 + rand() * 1.2;
    scene.add(m);
    ripples.push(m);
  }
}

/* ============================================================
   Camera controls — no UI, pure drag / pinch / wheel
   ============================================================ */

const defaultView = {
  theta: Math.PI * 0.222,
  phi: 1.10,
  radius: 20.4,
  target: new THREE.Vector3(-0.15, 1.70, 1.10)
};
const view = {
  theta: defaultView.theta,
  phi: defaultView.phi,
  radius: defaultView.radius,
  target: defaultView.target.clone(),
  tTheta: defaultView.theta,
  tPhi: defaultView.phi,
  tRadius: defaultView.radius,
  tTarget: defaultView.target.clone()
};

const pointers = new Map();
let dragging = false;
let lastPointer = { x: 0, y: 0 };
let lastPinchDist = 0;
let lastInteraction = performance.now();
let startPointer = { x: 0, y: 0 };
let moved = false;
let idleDriftEnabled = true;

function clampView() {
  view.tPhi = THREE.MathUtils.clamp(view.tPhi, 0.38, 1.34);
  view.tRadius = THREE.MathUtils.clamp(view.tRadius, 9.5, 29.5);
  view.tTarget.x = THREE.MathUtils.clamp(view.tTarget.x, -1.4, 1.3);
  view.tTarget.y = THREE.MathUtils.clamp(view.tTarget.y, 0.8, 3.5);
  view.tTarget.z = THREE.MathUtils.clamp(view.tTarget.z, -1.4, 1.3);
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lastInteraction = performance.now();
  moved = false;
  startPointer = { x: e.clientX, y: e.clientY };
  if (pointers.size === 1) {
    dragging = true;
    lastPointer = { x: e.clientX, y: e.clientY };
  } else if (pointers.size === 2) {
    dragging = false;
    const [a, b] = [...pointers.values()];
    lastPinchDist = Math.hypot(a.x - b.x, a.y - b.y);
  }
});

window.addEventListener('pointermove', (e) => {
  if (!pointers.has(e.pointerId)) return;
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lastInteraction = performance.now();

  if (pointers.size === 2) {
    const [a, b] = [...pointers.values()];
    const dist = Math.hypot(a.x - b.x, a.y - b.y);
    if (lastPinchDist > 0) {
      view.tRadius *= lastPinchDist / Math.max(dist, 1);
      clampView();
    }
    lastPinchDist = dist;
    return;
  }

  if (!dragging) return;
  const dx = e.clientX - lastPointer.x;
  const dy = e.clientY - lastPointer.y;
  lastPointer = { x: e.clientX, y: e.clientY };
  if (Math.hypot(e.clientX - startPointer.x, e.clientY - startPointer.y) > 3) moved = true;

  if (e.buttons === 2 || e.buttons === 4 || e.shiftKey) {
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
    const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
    view.tTarget.addScaledVector(right, -dx * view.radius * 0.0012);
    view.tTarget.addScaledVector(up, dy * view.radius * 0.0012);
    clampView();
    return;
  }

  view.tTheta -= dx * 0.0052;
  view.tPhi -= dy * 0.0042;
  clampView();
});

function endPointer(e) {
  pointers.delete(e.pointerId);
  if (pointers.size === 0) {
    dragging = false;
    lastPinchDist = 0;
  } else if (pointers.size === 1) {
    const p = [...pointers.values()][0];
    lastPointer = { x: p.x, y: p.y };
    lastPinchDist = 0;
  }
  lastInteraction = performance.now();
}
window.addEventListener('pointerup', endPointer);
window.addEventListener('pointercancel', endPointer);

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  lastInteraction = performance.now();
  view.tRadius *= Math.exp(e.deltaY * 0.0010);
  clampView();
}, { passive: false });

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

canvas.addEventListener('dblclick', () => {
  view.tTheta = defaultView.theta;
  view.tPhi = defaultView.phi;
  view.tRadius = defaultView.radius;
  view.tTarget.copy(defaultView.target);
  lastInteraction = performance.now();
});

window.addEventListener('resize', () => {
  renderer.setSize(window.innerWidth, window.innerHeight);
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
});

/* ============================================================
   Little animations
   ============================================================ */

const neonGlow = addGlow(1.52, 2.1, 1.12, 0xff9d7a, 1.45, 0.3);
let catTailTime = 0;

// puddle ripple material references need per-mesh opacity
const rainGeoPositions = rainGeo.attributes.position.array;

function updateRain(dt) {
  for (let i = 0; i < RAIN_COUNT; i++) {
    const d = rainData[i];
    d.y -= d.speed * dt;
    d.x += 1.2 * dt;
    if (d.y < 0.05) {
      d.y = 8.5 + Math.random() * 3.5;
      d.x = (Math.random() - 0.5) * 13.5;
      d.z = (Math.random() - 0.5) * 13.5;
    }
    const k = i * 6;
    rainGeoPositions[k] = d.x;
    rainGeoPositions[k + 1] = d.y;
    rainGeoPositions[k + 2] = d.z;
    rainGeoPositions[k + 3] = d.x + 0.025;
    rainGeoPositions[k + 4] = d.y - d.len;
    rainGeoPositions[k + 5] = d.z + 0.01;
  }
  rainGeo.attributes.position.needsUpdate = true;

  // dynamic near-lamp patch
  const near = rainGroup.children.find((c) => c.userData.dynamic);
  if (near) {
    const p = near.geometry.attributes.position.array;
    for (let i = 0; i < p.length; i += 6) {
      p[i + 1] -= (6.8 + (i % 7) * 0.2) * dt;
      p[i + 4] -= (6.8 + (i % 7) * 0.2) * dt;
      if (p[i + 1] < 0.1) {
        const x = -3.35 + (Math.random() - 0.5) * 5.0;
        const z = 3.0 + (Math.random() - 0.5) * 4.2;
        const y = 6.0 + Math.random() * 1.2;
        const len = 0.3 + Math.random() * 0.6;
        p[i] = x; p[i + 1] = y; p[i + 2] = z;
        p[i + 3] = x + 0.02; p[i + 4] = y - len; p[i + 5] = z;
      }
    }
    near.geometry.attributes.position.needsUpdate = true;
  }
}

function updateRipples(dt) {
  ripples.forEach((r) => {
    r.userData.life += dt * r.userData.rate;
    if (r.userData.life >= 1) {
      r.userData.life = 0;
      const a = Math.random() * Math.PI * 2;
      const rad = 2.4 + Math.random() * 6.5;
      r.position.x = Math.cos(a) * rad;
      r.position.z = Math.sin(a) * rad;
      r.position.y = Math.random() > 0.35 ? 0.052 : 0.175;
    }
    const l = r.userData.life;
    const s = 0.35 + l * 1.8;
    r.scale.set(s, s, 1);
    r.material.opacity = Math.sin(l * Math.PI) * 0.38;
  });
}

/* ============================================================
   Main loop
   ============================================================ */

const clock = new THREE.Clock();
let elapsed = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  elapsed += dt;

  // idle drift after a while
  const idle = (performance.now() - lastInteraction) / 1000;
  if (idle > 12 && !dragging && idleDriftEnabled) {
    view.tTheta += dt * 0.018;
  }

  const damp = 1 - Math.exp(-dt * 8.5);
  view.theta += (view.tTheta - view.theta) * damp;
  view.phi += (view.tPhi - view.phi) * damp;
  view.radius += (view.tRadius - view.radius) * damp;
  view.target.lerp(view.tTarget, damp);

  const sp = Math.sin(view.phi);
  camera.position.set(
    view.target.x + view.radius * sp * Math.sin(view.theta),
    view.target.y + view.radius * Math.cos(view.phi),
    view.target.z + view.radius * sp * Math.cos(view.theta)
  );
  camera.lookAt(view.target);

  updateRain(dt);
  updateRipples(dt);

  // lantern sway & neon breathing
  neonGlow.material.opacity = 0.26 + Math.sin(elapsed * 2.1) * 0.03 + Math.sin(elapsed * 11.3) * 0.01;
  catTailTime += dt;
  cat.rotation.y = -0.28 + Math.sin(catTailTime * 0.7) * 0.025;

  // gentle wisp of mist near the alley
  hemi.intensity = 0.48 + Math.sin(elapsed * 0.17) * 0.015;

  renderer.render(scene, camera);
}

animate();

// expose just enough for local debugging / deterministic screenshots
window.__HOSHI = {
  scene,
  world,
  camera,
  renderer,
  view,
  defaultView,
  interactive: INTERACTIVE,
  rainGroup,
  setIdleDrift(enabled) {
    idleDriftEnabled = !!enabled;
  },
  setDawn() {
    rainGroup.visible = false;
    scene.fog.color.setHex(0x1d2a3b);
    scene.fog.density = 0.0068;
    hemi.color.setHex(0xa4b6cc);
    hemi.intensity = 0.86;
    moonLight.color.setHex(0xf0ddc6);
    moonLight.intensity = 1.42;
    if (!dawnLight) {
      dawnLight = new THREE.DirectionalLight(0xffd9ba, 0.62);
      dawnLight.position.set(9, 7, 5);
      scene.add(dawnLight);
    }
    dawnLight.visible = true;
    dawnLight.intensity = 0.62;
    renderer.toneMappingExposure = 1.14;
  },
  setView(t, p, r) {
    view.tTheta = t;
    view.tPhi = p;
    view.tRadius = r;
    view.theta = t;
    view.phi = p;
    view.radius = r;
  }
};
