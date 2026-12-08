import './main.js';
import * as THREE from 'three';
import { gameAudio } from './audio.js';

/* ============================================================
   《雨夜便利店》 第一幕灰盒原型
   - 玩家：无名夜班店员
   - 第一位客人：美咲
   - 核心动作：取热咖啡 / 借伞 / 对话选择 / 便签留痕
   ============================================================ */

const H = window.__HOSHI;
if (!H) throw new Error('HOSHI scene did not initialise');

const { scene, world, camera, renderer, view, interactive } = H;
const canvas = document.getElementById('stage');
H.setIdleDrift(false);

const ui = {
  title: document.getElementById('title-screen'),
  start: document.getElementById('start-btn'),
  hover: document.getElementById('hover-label'),
  hint: document.getElementById('hint-toast'),
  fade: document.getElementById('scene-fade'),
  dawn: document.getElementById('dawn-wash'),
  dialogue: document.getElementById('dialogue-layer'),
  panel: document.getElementById('dialogue-panel'),
  portrait: document.getElementById('portrait'),
  speaker: document.getElementById('speaker-name'),
  text: document.getElementById('dialogue-text'),
  choices: document.getElementById('choices'),
  footer: document.getElementById('dialogue-footer'),
  continueLabel: document.getElementById('continue-label'),
  endCard: document.getElementById('end-card'),
  endTraces: document.getElementById('end-traces'),
  endQuote: document.getElementById('end-quote'),
  restart: document.getElementById('restart-btn'),
  free: document.getElementById('free-btn'),
  sound: document.getElementById('sound-toggle')
};

function updateSoundButton() {
  if (!ui.sound) return;
  const muted = gameAudio.muted;
  ui.sound.classList.toggle('muted', muted);
  ui.sound.setAttribute('aria-pressed', String(!muted));
  ui.sound.setAttribute('aria-label', muted ? '打开声音' : '关闭声音');
}

function toggleSound() {
  if (!gameAudio.ready) {
    gameAudio.init().then(() => {
      if (gameAudio.ready && !gameAudio.started) gameAudio.startAmbient();
      updateSoundButton();
    });
    return;
  }
  const muted = gameAudio.toggleMute();
  updateSoundButton();
  if (state.started && state.phase !== 'done') {
    showHint(muted ? '声音已关闭 · 按 M 打开' : '声音已开启', 2200);
  }
}

ui.sound?.addEventListener('click', (event) => {
  event.stopPropagation();
  toggleSound();
});

window.addEventListener('keydown', (event) => {
  if (event.key !== 'm' && event.key !== 'M') return;
  if (!state.started) return;
  event.preventDefault();
  toggleSound();
});

document.addEventListener('pointerdown', () => {
  if (gameAudio.ready && gameAudio.ctx.state === 'suspended') {
    gameAudio.ctx.resume().catch(() => {});
  }
}, { passive: true });

/* ---------------- renderer / camera ---------------- */

const GAME_VIEW = {
  theta: 0.63,
  phi: 1.14,
  radius: 13.0,
  target: new THREE.Vector3(-0.55, 1.35, 0.9)
};

function homeView() {
  const narrow = window.innerWidth / window.innerHeight < 0.85;
  if (!narrow) return GAME_VIEW;
  return {
    theta: 0.64,
    phi: 1.16,
    radius: 17.7,
    target: new THREE.Vector3(-0.95, 1.32, 1.0)
  };
}

function entryView() {
  const base = homeView();
  const narrow = window.innerWidth / window.innerHeight < 0.85;
  return {
    theta: base.theta - 0.025,
    phi: base.phi + 0.008,
    radius: base.radius + (narrow ? 0.8 : 1.05),
    target: base.target
  };
}

const VIEW_VENDING = {
  theta: 0.54,
  phi: 1.19,
  radius: 9.8,
  target: new THREE.Vector3(-2.65, 1.16, 1.3)
};

const VIEW_UMBRELLA = {
  theta: 0.5,
  phi: 1.23,
  radius: 9.6,
  target: new THREE.Vector3(0.08, 1.0, 1.15)
};

const VIEW_CHILLER = {
  theta: 0.54,
  phi: 1.16,
  radius: 9.7,
  target: new THREE.Vector3(0.28, 0.92, 0.43)
};

const VIEW_CANDLE = {
  theta: 0.46,
  phi: 1.18,
  radius: 9.7,
  target: new THREE.Vector3(-0.16, 1.05, -0.48)
};

const VIEW_ODEN = {
  theta: 0.52,
  phi: 1.18,
  radius: 9.7,
  target: new THREE.Vector3(-1.05, 1.16, 0.2)
};

const VIEW_TEA = {
  theta: 0.5,
  phi: 1.18,
  radius: 9.5,
  target: new THREE.Vector3(-0.45, 1.15, -0.18)
};

const VIEW_PHONE = {
  theta: 0.48,
  phi: 1.16,
  radius: 9.5,
  target: new THREE.Vector3(-0.2, 1.12, -0.4)
};

const VIEW_CATFOOD = {
  theta: 0.54,
  phi: 1.18,
  radius: 9.7,
  target: new THREE.Vector3(-2.35, 0.92, 0.28)
};

const VIEW_BOARD = {
  theta: 0.63,
  phi: 1.2,
  radius: 9.4,
  target: new THREE.Vector3(1.68, 0.82, 1.54)
};

const END_VIEW = {
  theta: 0.66,
  phi: 1.17,
  radius: 15.2,
  target: new THREE.Vector3(-0.6, 1.72, 0.55)
};

function setCamera(cfg, immediate = false) {
  view.tTheta = cfg.theta;
  view.tPhi = cfg.phi;
  view.tRadius = cfg.radius;
  view.tTarget.copy(cfg.target);
  if (immediate) {
    view.theta = cfg.theta;
    view.phi = cfg.phi;
    view.radius = cfg.radius;
    view.target.copy(cfg.target);
  }
}

/* ---------------- state ---------------- */

const state = {
  phase: 'title',
  act: 1,
  started: false,
  coffee: false,
  umbrella: false,
  note: false,
  pudding: false,
  candle: false,
  bagMessage: false,
  oden: false,
  tea: false,
  phone: false,
  snack: false,
  chiyoMilk: false,
  chiyoCatFood: false,
  repairedUmbrella: false,
  boardWritten: false,
  locked: false,
  motion: null,
  activeBody: null,
  hoverId: null,
  endShown: false,
  canT: 0,
  umbrellaT: 0,
  noteT: 0,
  puddingT: 0,
  candleT: 0,
  odenT: 0,
  teaT: 0,
  snackT: 0
};

const timers = new Set();
function after(ms, fn) {
  const id = window.setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
  return id;
}

/* ---------------- toon helpers ---------------- */

const ramp = new THREE.DataTexture(new Uint8Array([50, 118, 190, 255]), 4, 1, THREE.RedFormat);
ramp.minFilter = THREE.NearestFilter;
ramp.magFilter = THREE.NearestFilter;
ramp.generateMipmaps = false;
ramp.needsUpdate = true;

function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({ color, gradientMap: ramp, ...opts });
}

function mat(color) {
  return toon(color);
}

const outlineMat = new THREE.MeshBasicMaterial({
  color: 0x070b12,
  side: THREE.BackSide
});

function addOutline(mesh, scale = 1.03) {
  const o = new THREE.Mesh(mesh.geometry, outlineMat);
  o.scale.setScalar(scale);
  o.castShadow = false;
  o.receiveShadow = false;
  mesh.add(o);
  return o;
}

function addMesh(parent, geo, material, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function limb(parent, a, b, radius, material, segments = 8) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, segments), material);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize());
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

const shadowTex = (() => {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,.56)');
  g.addColorStop(0.45, 'rgba(0,0,0,.24)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
})();

/* ---------------- portrait ---------------- */

function finishPortrait(ctx, cfg) {
  const w = 360;
  const h = 440;

  ctx.save();

  // storefront spill: a soft colour wash across one side
  ctx.globalCompositeOperation = 'soft-light';
  const wash = ctx.createLinearGradient(0, 60, w, 430);
  wash.addColorStop(0, cfg.coolWash || 'rgba(98,178,190,.14)');
  wash.addColorStop(0.52, 'rgba(255,255,255,0)');
  wash.addColorStop(1, cfg.warmWash || 'rgba(255,186,116,.2)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, w, h);

  // a little ambient occlusion under the jaw and hairline
  ctx.globalCompositeOperation = 'multiply';
  const jaw = ctx.createRadialGradient(180, 324, 14, 180, 310, 124);
  jaw.addColorStop(0, 'rgba(76,49,42,.14)');
  jaw.addColorStop(0.55, 'rgba(76,49,42,.05)');
  jaw.addColorStop(1, 'rgba(76,49,42,0)');
  ctx.fillStyle = jaw;
  ctx.fillRect(64, 248, 232, 148);

  // soft rim from the awning / streetlamp
  ctx.globalCompositeOperation = 'screen';
  const rim = ctx.createLinearGradient(258, 120, 340, 390);
  rim.addColorStop(0, cfg.rim || 'rgba(255,207,149,.35)');
  rim.addColorStop(0.65, 'rgba(255,255,255,0)');
  ctx.fillStyle = rim;
  ctx.fillRect(210, 90, 150, 330);

  // hair sheen, kept light so it reads as paint rather than a stripe
  ctx.strokeStyle = cfg.hairLight || 'rgba(235,190,142,.22)';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(180, 204, 100, -2.62, -2.22);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(180, 204, 104, -1.06, -0.72);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(180, 204, 88, -2.78, -2.48);
  ctx.stroke();

  // catchlights and a lower-lid warmth; the eyes sit in similar places in all portraits
  const eyes = cfg.eyes || [[153, 219], [215, 219]];
  ctx.fillStyle = 'rgba(255,250,232,.7)';
  eyes.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x + 2.4, y - 2.7, 2.25, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.strokeStyle = 'rgba(255,224,197,.16)';
  ctx.lineWidth = 1.3;
  eyes.forEach(([x, y]) => {
    ctx.beginPath();
    ctx.arc(x, y + 1, 7.5, 0.18, Math.PI - 0.18);
    ctx.stroke();
  });

  // shoulder sheen
  ctx.strokeStyle = cfg.shoulder || 'rgba(255,225,188,.18)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(250, 342);
  ctx.quadraticCurveTo(278, 360, 294, 404);
  ctx.stroke();

  // bokeh flecks in the background, blurred by the shallow-focus frame
  ctx.globalCompositeOperation = 'screen';
  const flecks = cfg.flecks || [
    [56, 170, 2.2, 'rgba(255,201,128,.45)'],
    [82, 238, 1.2, 'rgba(151,216,212,.35)'],
    [302, 154, 1.8, 'rgba(255,209,143,.3)'],
    [284, 342, 1.1, 'rgba(135,204,204,.28)']
  ];
  flecks.forEach(([x, y, r, color]) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r * 8);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r * 8, y - r * 8, r * 16, r * 16);
  });

  // vignette
  ctx.globalCompositeOperation = 'source-over';
  const vignette = ctx.createRadialGradient(180, 196, 74, 180, 218, 292);
  vignette.addColorStop(0.46, 'rgba(2,7,10,0)');
  vignette.addColorStop(1, 'rgba(2,7,10,.38)');
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, w, h);

  // fine film grain
  ctx.globalAlpha = 0.055;
  for (let i = 0; i < 620; i++) {
    ctx.fillStyle = i % 2 ? '#fff' : '#000';
    ctx.fillRect((i * 67) % w, (i * 139) % h, 1.1, 1.1);
  }
  ctx.globalAlpha = 1;
  ctx.restore();
}

function makePortrait() {
  const c = document.createElement('canvas');
  c.width = 540;
  c.height = 660;
  const ctx = c.getContext('2d');
  ctx.scale(1.5, 1.5);

  const bg = ctx.createLinearGradient(0, 0, 360, 440);
  bg.addColorStop(0, '#213b43');
  bg.addColorStop(0.52, '#12252e');
  bg.addColorStop(1, '#09151c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 440);

  // out-of-focus shop lights
  ctx.globalAlpha = 0.35;
  for (const [x, y, r, color] of [
    [58, 88, 46, 'rgba(255,206,135,.35)'],
    [302, 146, 72, 'rgba(85,179,184,.18)'],
    [282, 350, 95, 'rgba(255,130,95,.09)']
  ]) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.globalAlpha = 1;

  // faint rain on glass
  ctx.strokeStyle = 'rgba(203,228,230,.10)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 18; i++) {
    const x = 20 + i * 21;
    ctx.beginPath();
    ctx.moveTo(x, 20 + (i * 47) % 80);
    ctx.lineTo(x + 10, 110 + (i * 37) % 260);
    ctx.stroke();
  }

  const ink = '#2b2427';

  // shoulders / coat
  ctx.fillStyle = '#243b47';
  ctx.beginPath();
  ctx.moveTo(42, 440);
  ctx.lineTo(56, 360);
  ctx.quadraticCurveTo(128, 310, 180, 312);
  ctx.quadraticCurveTo(236, 312, 306, 360);
  ctx.lineTo(322, 440);
  ctx.closePath();
  ctx.fill();

  // scarf / collar
  ctx.fillStyle = '#cf6b5c';
  ctx.beginPath();
  ctx.moveTo(130, 330);
  ctx.quadraticCurveTo(180, 350, 232, 330);
  ctx.quadraticCurveTo(222, 372, 180, 380);
  ctx.quadraticCurveTo(138, 372, 130, 330);
  ctx.fill();

  // neck
  ctx.fillStyle = '#dfb69e';
  ctx.fillRect(164, 286, 34, 46);

  // hair mass behind
  ctx.fillStyle = '#30272e';
  ctx.beginPath();
  ctx.ellipse(180, 210, 116, 130, 0, 0, Math.PI * 2);
  ctx.fill();

  // face
  ctx.fillStyle = '#efcbb5';
  ctx.beginPath();
  ctx.ellipse(180, 205, 83, 100, 0, 0, Math.PI * 2);
  ctx.fill();

  // ear
  ctx.fillStyle = '#e2baa2';
  ctx.beginPath();
  ctx.ellipse(99, 216, 15, 24, -0.18, 0, Math.PI * 2);
  ctx.ellipse(261, 216, 15, 24, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // hair front / fringe
  ctx.fillStyle = '#322730';
  ctx.beginPath();
  ctx.moveTo(92, 197);
  ctx.quadraticCurveTo(92, 94, 178, 92);
  ctx.quadraticCurveTo(270, 93, 270, 202);
  ctx.quadraticCurveTo(254, 151, 222, 135);
  ctx.quadraticCurveTo(190, 172, 154, 137);
  ctx.quadraticCurveTo(120, 159, 92, 197);
  ctx.fill();

  // side strands
  ctx.fillStyle = '#2b2229';
  ctx.beginPath();
  ctx.moveTo(103, 146);
  ctx.quadraticCurveTo(78, 224, 102, 314);
  ctx.lineTo(64, 301);
  ctx.quadraticCurveTo(60, 200, 98, 135);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(252, 137);
  ctx.quadraticCurveTo(288, 224, 260, 322);
  ctx.lineTo(300, 292);
  ctx.quadraticCurveTo(305, 190, 266, 128);
  ctx.fill();

  // hair tie / bun behind
  ctx.fillStyle = '#271f26';
  ctx.beginPath();
  ctx.arc(270, 135, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c58d58';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(269, 137, 23, 15, 0.25, 0, Math.PI * 2);
  ctx.stroke();

  // eyebrows
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(132, 195);
  ctx.quadraticCurveTo(151, 187, 170, 194);
  ctx.moveTo(195, 194);
  ctx.quadraticCurveTo(215, 186, 235, 196);
  ctx.stroke();

  // eyes: tired but warm
  ctx.fillStyle = '#f8f0df';
  ctx.beginPath();
  ctx.ellipse(150, 222, 22, 12, 0.05, 0, Math.PI * 2);
  ctx.ellipse(216, 222, 22, 12, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#3e4a4d';
  ctx.beginPath();
  ctx.ellipse(154, 224, 8, 10, 0, 0, Math.PI * 2);
  ctx.ellipse(215, 224, 8, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f9e4c8';
  ctx.beginPath();
  ctx.arc(157, 220, 2.6, 0, Math.PI * 2);
  ctx.arc(218, 220, 2.6, 0, Math.PI * 2);
  ctx.fill();

  // upper lash line
  ctx.strokeStyle = '#352b2f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(126, 219);
  ctx.quadraticCurveTo(151, 202, 176, 219);
  ctx.moveTo(191, 219);
  ctx.quadraticCurveTo(216, 202, 242, 220);
  ctx.stroke();

  // nose
  ctx.strokeStyle = 'rgba(140,92,74,.5)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(184, 240);
  ctx.quadraticCurveTo(178, 252, 187, 254);
  ctx.stroke();

  // mouth, a little tired but gentle
  ctx.strokeStyle = '#8e514d';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(163, 281);
  ctx.quadraticCurveTo(180, 290, 201, 280);
  ctx.stroke();
  ctx.fillStyle = 'rgba(202,109,103,.20)';
  ctx.beginPath();
  ctx.ellipse(135, 264, 20, 9, 0.1, 0, Math.PI * 2);
  ctx.ellipse(228, 264, 20, 9, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // rim light from the store
  ctx.strokeStyle = 'rgba(255,210,154,.42)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(261, 140);
  ctx.quadraticCurveTo(291, 239, 259, 318);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(130,205,205,.16)';
  ctx.beginPath();
  ctx.moveTo(100, 150);
  ctx.quadraticCurveTo(79, 240, 104, 324);
  ctx.stroke();

  // subtle paper grain
  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 380; i++) {
    ctx.fillStyle = i % 2 ? '#fff' : '#000';
    ctx.fillRect((i * 73) % 360, (i * 137) % 440, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  finishPortrait(ctx, {
    eyes: [[153, 220], [215, 220]],
    hairLight: 'rgba(228,177,128,.3)',
    rim: 'rgba(255,207,148,.38)',
    warmWash: 'rgba(255,188,119,.22)',
    coolWash: 'rgba(95,174,189,.16)',
    shoulder: 'rgba(255,225,188,.18)'
  });
  return c.toDataURL('image/jpeg', 0.92);
}

function makeKoharuPortrait() {
  const c = document.createElement('canvas');
  c.width = 540;
  c.height = 660;
  const ctx = c.getContext('2d');
  ctx.scale(1.5, 1.5);

  const bg = ctx.createLinearGradient(0, 0, 360, 440);
  bg.addColorStop(0, '#2c3e42');
  bg.addColorStop(0.55, '#15272c');
  bg.addColorStop(1, '#0a1519');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 440);

  ctx.globalAlpha = 0.4;
  const b1 = ctx.createRadialGradient(300, 70, 3, 300, 70, 105);
  b1.addColorStop(0, 'rgba(255,212,126,.4)');
  b1.addColorStop(1, 'rgba(255,212,126,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(195, 0, 165, 210);
  const b2 = ctx.createRadialGradient(58, 350, 3, 58, 350, 120);
  b2.addColorStop(0, 'rgba(103,197,192,.2)');
  b2.addColorStop(1, 'rgba(103,197,192,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, 230, 180, 210);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(201,232,232,.08)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 16; i++) {
    const x = 16 + i * 22;
    ctx.beginPath();
    ctx.moveTo(x, 18 + (i * 43) % 90);
    ctx.lineTo(x + 9, 120 + (i * 41) % 250);
    ctx.stroke();
  }

  const ink = '#2e2528';

  // yellow rain hood / shoulder, kept low so the face is the focus
  ctx.fillStyle = '#d6b04e';
  ctx.beginPath();
  ctx.moveTo(30, 440);
  ctx.lineTo(46, 365);
  ctx.quadraticCurveTo(110, 326, 180, 324);
  ctx.quadraticCurveTo(250, 326, 318, 364);
  ctx.lineTo(332, 440);
  ctx.closePath();
  ctx.fill();

  // sailor blouse
  ctx.fillStyle = '#e7e1d4';
  ctx.beginPath();
  ctx.moveTo(74, 440);
  ctx.lineTo(88, 370);
  ctx.quadraticCurveTo(138, 342, 180, 342);
  ctx.quadraticCurveTo(224, 342, 274, 370);
  ctx.lineTo(286, 440);
  ctx.closePath();
  ctx.fill();

  // navy collar
  ctx.fillStyle = '#243b4a';
  ctx.beginPath();
  ctx.moveTo(84, 374);
  ctx.quadraticCurveTo(142, 330, 180, 356);
  ctx.quadraticCurveTo(218, 330, 278, 374);
  ctx.lineTo(258, 392);
  ctx.quadraticCurveTo(218, 358, 180, 382);
  ctx.quadraticCurveTo(142, 358, 102, 392);
  ctx.closePath();
  ctx.fill();

  // neck
  ctx.fillStyle = '#e9c0a7';
  ctx.fillRect(164, 296, 34, 48);

  // hair mass
  ctx.fillStyle = '#4a352e';
  ctx.beginPath();
  ctx.ellipse(180, 208, 118, 128, 0, 0, Math.PI * 2);
  ctx.fill();

  // face
  ctx.fillStyle = '#f3d1bd';
  ctx.beginPath();
  ctx.ellipse(180, 203, 84, 96, 0, 0, Math.PI * 2);
  ctx.fill();

  // ears
  ctx.fillStyle = '#e6bda5';
  ctx.beginPath();
  ctx.ellipse(99, 214, 14, 23, -0.18, 0, Math.PI * 2);
  ctx.ellipse(261, 214, 14, 23, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // bob haircut
  ctx.fillStyle = '#4a352e';
  ctx.beginPath();
  ctx.moveTo(88, 198);
  ctx.quadraticCurveTo(92, 92, 180, 90);
  ctx.quadraticCurveTo(270, 91, 272, 200);
  ctx.quadraticCurveTo(254, 152, 228, 132);
  ctx.quadraticCurveTo(195, 170, 154, 132);
  ctx.quadraticCurveTo(118, 155, 88, 198);
  ctx.fill();
  // side locks
  ctx.beginPath();
  ctx.moveTo(104, 150);
  ctx.quadraticCurveTo(70, 242, 104, 325);
  ctx.lineTo(65, 316);
  ctx.quadraticCurveTo(55, 214, 94, 132);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(252, 132);
  ctx.quadraticCurveTo(298, 235, 260, 326);
  ctx.lineTo(298, 306);
  ctx.quadraticCurveTo(315, 200, 270, 126);
  ctx.fill();

  // red ribbon on the left side
  ctx.fillStyle = '#c34e4c';
  ctx.beginPath();
  ctx.moveTo(86, 152);
  ctx.lineTo(58, 130);
  ctx.lineTo(56, 174);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(90, 154);
  ctx.lineTo(112, 124);
  ctx.lineTo(122, 164);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8f3739';
  ctx.beginPath();
  ctx.arc(91, 153, 8, 0, Math.PI * 2);
  ctx.fill();

  // brows
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(131, 192);
  ctx.quadraticCurveTo(151, 184, 171, 191);
  ctx.moveTo(195, 191);
  ctx.quadraticCurveTo(216, 183, 237, 193);
  ctx.stroke();

  // big, warm eyes
  ctx.fillStyle = '#f8f0df';
  ctx.beginPath();
  ctx.ellipse(150, 220, 23, 14, 0.04, 0, Math.PI * 2);
  ctx.ellipse(216, 220, 23, 14, -0.04, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5b4b41';
  ctx.beginPath();
  ctx.ellipse(153, 221, 10, 12, 0, 0, Math.PI * 2);
  ctx.ellipse(214, 221, 10, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d2628';
  ctx.beginPath();
  ctx.ellipse(153, 222, 5, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(214, 222, 5, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff9eb';
  ctx.beginPath();
  ctx.arc(157, 217, 3.4, 0, Math.PI * 2);
  ctx.arc(218, 217, 3.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#3a2d30';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(126, 216);
  ctx.quadraticCurveTo(151, 197, 178, 216);
  ctx.moveTo(189, 216);
  ctx.quadraticCurveTo(217, 197, 243, 217);
  ctx.stroke();

  // nose and smile
  ctx.strokeStyle = 'rgba(150,98,80,.45)';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(184, 240);
  ctx.quadraticCurveTo(179, 250, 187, 252);
  ctx.stroke();
  ctx.strokeStyle = '#9d5f5b';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(164, 276);
  ctx.quadraticCurveTo(180, 287, 200, 275);
  ctx.stroke();
  ctx.fillStyle = 'rgba(209,121,113,.22)';
  ctx.beginPath();
  ctx.ellipse(134, 259, 18, 8, 0.1, 0, Math.PI * 2);
  ctx.ellipse(229, 259, 18, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // red ribbon at the collar
  ctx.fillStyle = '#c34e4c';
  ctx.beginPath();
  ctx.moveTo(160, 366);
  ctx.lineTo(143, 374);
  ctx.lineTo(159, 389);
  ctx.lineTo(172, 379);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(177, 377);
  ctx.lineTo(197, 366);
  ctx.lineTo(202, 385);
  ctx.lineTo(183, 391);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#e7e1d4';
  ctx.beginPath();
  ctx.arc(178, 382, 5, 0, Math.PI * 2);
  ctx.fill();

  // light rim
  ctx.strokeStyle = 'rgba(255,214,147,.4)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(267, 137);
  ctx.quadraticCurveTo(300, 238, 264, 318);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(119,204,201,.14)';
  ctx.beginPath();
  ctx.moveTo(100, 146);
  ctx.quadraticCurveTo(72, 242, 103, 330);
  ctx.stroke();

  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 ? '#fff' : '#000';
    ctx.fillRect((i * 67) % 360, (i * 131) % 440, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  finishPortrait(ctx, {
    eyes: [[153, 221], [214, 221]],
    hairLight: 'rgba(226,177,134,.3)',
    rim: 'rgba(255,213,147,.34)',
    warmWash: 'rgba(255,190,120,.18)',
    coolWash: 'rgba(112,198,194,.18)',
    shoulder: 'rgba(255,225,188,.16)'
  });
  return c.toDataURL('image/jpeg', 0.92);
}

function makeSatoPortrait() {
  const c = document.createElement('canvas');
  c.width = 540;
  c.height = 660;
  const ctx = c.getContext('2d');
  ctx.scale(1.5, 1.5);

  const bg = ctx.createLinearGradient(0, 0, 360, 440);
  bg.addColorStop(0, '#29383f');
  bg.addColorStop(0.55, '#14242b');
  bg.addColorStop(1, '#091319');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 440);

  ctx.globalAlpha = 0.35;
  const b1 = ctx.createRadialGradient(62, 118, 2, 62, 118, 100);
  b1.addColorStop(0, 'rgba(255,195,121,.3)');
  b1.addColorStop(1, 'rgba(255,195,121,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(0, 20, 190, 200);
  const b2 = ctx.createRadialGradient(310, 300, 2, 310, 300, 125);
  b2.addColorStop(0, 'rgba(100,192,194,.15)');
  b2.addColorStop(1, 'rgba(100,192,194,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(180, 170, 180, 270);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(207,230,231,.08)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    const x = 14 + i * 23;
    ctx.beginPath();
    ctx.moveTo(x, 16 + (i * 41) % 80);
    ctx.lineTo(x + 8, 118 + (i * 39) % 250);
    ctx.stroke();
  }

  const ink = '#2a2527';

  // jacket
  ctx.fillStyle = '#29424f';
  ctx.beginPath();
  ctx.moveTo(30, 440);
  ctx.lineTo(52, 354);
  ctx.quadraticCurveTo(128, 312, 180, 312);
  ctx.quadraticCurveTo(232, 312, 310, 354);
  ctx.lineTo(330, 440);
  ctx.closePath();
  ctx.fill();

  // inner shirt / collar
  ctx.fillStyle = '#d8c6a4';
  ctx.beginPath();
  ctx.moveTo(138, 326);
  ctx.quadraticCurveTo(180, 349, 222, 326);
  ctx.lineTo(205, 372);
  ctx.quadraticCurveTo(180, 391, 155, 372);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#233946';
  ctx.beginPath();
  ctx.moveTo(138, 326);
  ctx.lineTo(166, 364);
  ctx.lineTo(180, 341);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(222, 326);
  ctx.lineTo(195, 364);
  ctx.lineTo(180, 341);
  ctx.closePath();
  ctx.fill();

  // reflective jacket stripe
  ctx.fillStyle = 'rgba(221,204,163,.78)';
  ctx.fillRect(38, 392, 82, 8);
  ctx.fillRect(238, 392, 84, 8);
  ctx.fillStyle = 'rgba(228,135,76,.8)';
  ctx.fillRect(38, 382, 82, 3);
  ctx.fillRect(238, 382, 84, 3);
  // little chest star badge
  ctx.fillStyle = '#d5b35e';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? 4 : 10;
    ctx.lineTo(267 + Math.cos(a) * r, 345 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();

  // neck
  ctx.fillStyle = '#d4aa90';
  ctx.fillRect(160, 286, 40, 54);

  // head
  ctx.fillStyle = '#e4bda4';
  ctx.beginPath();
  ctx.ellipse(180, 200, 86, 101, 0, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.fillStyle = '#d8ae95';
  ctx.beginPath();
  ctx.ellipse(96, 211, 15, 25, -0.18, 0, Math.PI * 2);
  ctx.ellipse(264, 211, 15, 25, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // short black hair
  ctx.fillStyle = '#262326';
  ctx.beginPath();
  ctx.moveTo(93, 191);
  ctx.quadraticCurveTo(91, 98, 181, 92);
  ctx.quadraticCurveTo(274, 96, 268, 194);
  ctx.quadraticCurveTo(252, 145, 225, 127);
  ctx.quadraticCurveTo(195, 153, 160, 130);
  ctx.quadraticCurveTo(122, 147, 93, 191);
  ctx.fill();
  // sideburns
  ctx.fillRect(88, 162, 14, 58);
  ctx.fillRect(258, 162, 14, 58);

  // brows, a little tired
  ctx.strokeStyle = ink;
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(129, 190);
  ctx.quadraticCurveTo(150, 181, 171, 190);
  ctx.moveTo(194, 190);
  ctx.quadraticCurveTo(216, 181, 238, 191);
  ctx.stroke();

  // eyes
  ctx.fillStyle = '#f7edda';
  ctx.beginPath();
  ctx.ellipse(150, 216, 21, 11, 0.03, 0, Math.PI * 2);
  ctx.ellipse(216, 216, 21, 11, -0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d4238';
  ctx.beginPath();
  ctx.ellipse(153, 217, 8, 8, 0, 0, Math.PI * 2);
  ctx.ellipse(215, 217, 8, 8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#211c1d';
  ctx.beginPath();
  ctx.ellipse(153, 218, 4, 6, 0, 0, Math.PI * 2);
  ctx.ellipse(215, 218, 4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff8e8';
  ctx.beginPath();
  ctx.arc(156, 214, 2.5, 0, Math.PI * 2);
  ctx.arc(218, 214, 2.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#352c2e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(128, 213);
  ctx.quadraticCurveTo(151, 198, 177, 213);
  ctx.moveTo(190, 213);
  ctx.quadraticCurveTo(217, 198, 242, 214);
  ctx.stroke();

  // nose
  ctx.strokeStyle = 'rgba(135,91,73,.48)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(185, 238);
  ctx.quadraticCurveTo(179, 253, 188, 255);
  ctx.stroke();

  // mouth and slight stubble
  ctx.strokeStyle = '#854f49';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(160, 279);
  ctx.quadraticCurveTo(180, 287, 203, 277);
  ctx.stroke();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#3c3230';
  for (let i = 0; i < 55; i++) {
    ctx.fillRect(136 + (i * 37) % 90, 293 + (i * 23) % 26, 1.2, 1.2);
  }
  ctx.globalAlpha = 1;

  // warm rim from the store
  ctx.strokeStyle = 'rgba(255,196,135,.32)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(263, 136);
  ctx.quadraticCurveTo(293, 235, 268, 308);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(107,194,194,.12)';
  ctx.beginPath();
  ctx.moveTo(100, 146);
  ctx.quadraticCurveTo(78, 236, 104, 323);
  ctx.stroke();

  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 ? '#fff' : '#000';
    ctx.fillRect((i * 71) % 360, (i * 137) % 440, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  finishPortrait(ctx, {
    eyes: [[153, 217], [215, 217]],
    hairLight: 'rgba(150,166,186,.22)',
    rim: 'rgba(134,188,204,.28)',
    warmWash: 'rgba(255,185,125,.14)',
    coolWash: 'rgba(108,176,186,.14)',
    shoulder: 'rgba(214,226,225,.14)'
  });
  return c.toDataURL('image/jpeg', 0.92);
}

function makeChiyoPortrait() {
  const c = document.createElement('canvas');
  c.width = 540;
  c.height = 660;
  const ctx = c.getContext('2d');
  ctx.scale(1.5, 1.5);

  const bg = ctx.createLinearGradient(0, 0, 360, 440);
  bg.addColorStop(0, '#363a3a');
  bg.addColorStop(0.55, '#1d282b');
  bg.addColorStop(1, '#0d171b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 360, 440);

  ctx.globalAlpha = 0.38;
  const b1 = ctx.createRadialGradient(302, 110, 2, 302, 110, 120);
  b1.addColorStop(0, 'rgba(255,192,124,.32)');
  b1.addColorStop(1, 'rgba(255,192,124,0)');
  ctx.fillStyle = b1;
  ctx.fillRect(180, 0, 180, 240);
  const b2 = ctx.createRadialGradient(58, 322, 2, 58, 322, 125);
  b2.addColorStop(0, 'rgba(126,194,177,.16)');
  b2.addColorStop(1, 'rgba(126,194,177,0)');
  ctx.fillStyle = b2;
  ctx.fillRect(0, 190, 190, 250);
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(202,228,226,.075)';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 15; i++) {
    const x = 18 + i * 24;
    ctx.beginPath();
    ctx.moveTo(x, 16 + (i * 43) % 80);
    ctx.lineTo(x + 8, 120 + (i * 37) % 250);
    ctx.stroke();
  }

  const ink = '#2b2627';

  // cardigan
  ctx.fillStyle = '#7b6d65';
  ctx.beginPath();
  ctx.moveTo(30, 440);
  ctx.lineTo(46, 356);
  ctx.quadraticCurveTo(118, 314, 180, 314);
  ctx.quadraticCurveTo(242, 314, 314, 356);
  ctx.lineTo(330, 440);
  ctx.closePath();
  ctx.fill();
  // blouse / scarf
  ctx.fillStyle = '#d9ccb8';
  ctx.beginPath();
  ctx.moveTo(138, 328);
  ctx.quadraticCurveTo(180, 352, 222, 328);
  ctx.lineTo(210, 380);
  ctx.quadraticCurveTo(180, 398, 150, 380);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a95d58';
  ctx.beginPath();
  ctx.moveTo(136, 336);
  ctx.quadraticCurveTo(180, 368, 224, 336);
  ctx.lineTo(213, 365);
  ctx.quadraticCurveTo(180, 391, 147, 365);
  ctx.closePath();
  ctx.fill();
  // cardigan buttons
  ctx.fillStyle = '#4f4741';
  [378, 404, 430].forEach((y) => {
    ctx.beginPath();
    ctx.arc(232, y, 3, 0, Math.PI * 2);
    ctx.fill();
  });

  // neck
  ctx.fillStyle = '#d8b39f';
  ctx.fillRect(160, 288, 40, 50);

  // head
  ctx.fillStyle = '#e8c9b7';
  ctx.beginPath();
  ctx.ellipse(180, 202, 86, 100, 0, 0, Math.PI * 2);
  ctx.fill();
  // ears
  ctx.fillStyle = '#dcb8a5';
  ctx.beginPath();
  ctx.ellipse(96, 213, 14, 24, -0.18, 0, Math.PI * 2);
  ctx.ellipse(264, 213, 14, 24, 0.18, 0, Math.PI * 2);
  ctx.fill();

  // silver hair with a soft bun
  ctx.fillStyle = '#a8a8a4';
  ctx.beginPath();
  ctx.moveTo(92, 193);
  ctx.quadraticCurveTo(92, 99, 180, 92);
  ctx.quadraticCurveTo(271, 97, 268, 196);
  ctx.quadraticCurveTo(252, 150, 225, 130);
  ctx.quadraticCurveTo(193, 159, 158, 132);
  ctx.quadraticCurveTo(122, 150, 92, 193);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(272, 126, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8e8e8a';
  ctx.beginPath();
  ctx.arc(272, 126, 22, 0, Math.PI * 2);
  ctx.fill();
  // side strands
  ctx.fillStyle = '#969692';
  ctx.beginPath();
  ctx.moveTo(102, 153);
  ctx.quadraticCurveTo(78, 244, 104, 316);
  ctx.lineTo(72, 303);
  ctx.quadraticCurveTo(60, 211, 96, 136);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(254, 136);
  ctx.quadraticCurveTo(300, 225, 258, 316);
  ctx.lineTo(290, 299);
  ctx.quadraticCurveTo(306, 209, 268, 128);
  ctx.fill();

  // forehead wrinkles, laugh lines
  ctx.strokeStyle = 'rgba(125,91,77,.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(150, 172);
  ctx.quadraticCurveTo(180, 164, 211, 173);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(128, 252);
  ctx.quadraticCurveTo(139, 274, 132, 292);
  ctx.moveTo(232, 252);
  ctx.quadraticCurveTo(221, 274, 228, 292);
  ctx.stroke();

  // brows
  ctx.strokeStyle = '#77726f';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(130, 191);
  ctx.quadraticCurveTo(151, 183, 171, 192);
  ctx.moveTo(194, 192);
  ctx.quadraticCurveTo(216, 183, 236, 192);
  ctx.stroke();

  // kind eyes
  ctx.fillStyle = '#f7efe0';
  ctx.beginPath();
  ctx.ellipse(150, 218, 20, 11, 0.03, 0, Math.PI * 2);
  ctx.ellipse(216, 218, 20, 11, -0.03, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#574a41';
  ctx.beginPath();
  ctx.ellipse(153, 219, 7, 7, 0, 0, Math.PI * 2);
  ctx.ellipse(215, 219, 7, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2d2727';
  ctx.beginPath();
  ctx.ellipse(153, 219, 3.5, 5.2, 0, 0, Math.PI * 2);
  ctx.ellipse(215, 219, 3.5, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff9ec';
  ctx.beginPath();
  ctx.arc(156, 216, 2.2, 0, Math.PI * 2);
  ctx.arc(218, 216, 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5d514a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(127, 214);
  ctx.quadraticCurveTo(150, 202, 176, 214);
  ctx.moveTo(191, 214);
  ctx.quadraticCurveTo(216, 202, 241, 214);
  ctx.stroke();

  // round glasses
  ctx.strokeStyle = 'rgba(120,106,93,.72)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(150, 220, 34, 0, Math.PI * 2);
  ctx.arc(216, 220, 34, 0, Math.PI * 2);
  ctx.moveTo(184, 219);
  ctx.lineTo(192, 219);
  ctx.moveTo(116, 218);
  ctx.lineTo(98, 212);
  ctx.moveTo(250, 218);
  ctx.lineTo(268, 211);
  ctx.stroke();

  // nose
  ctx.strokeStyle = 'rgba(137,96,79,.42)';
  ctx.lineWidth = 2.3;
  ctx.beginPath();
  ctx.moveTo(184, 240);
  ctx.quadraticCurveTo(179, 252, 188, 254);
  ctx.stroke();

  // gentle smile
  ctx.strokeStyle = '#8f5d58';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(158, 280);
  ctx.quadraticCurveTo(180, 292, 204, 279);
  ctx.stroke();
  ctx.fillStyle = 'rgba(207,126,117,.18)';
  ctx.beginPath();
  ctx.ellipse(132, 260, 18, 8, 0.1, 0, Math.PI * 2);
  ctx.ellipse(227, 260, 18, 8, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // rim light
  ctx.strokeStyle = 'rgba(255,205,145,.3)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(264, 138);
  ctx.quadraticCurveTo(293, 236, 267, 311);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(119,190,184,.12)';
  ctx.beginPath();
  ctx.moveTo(100, 149);
  ctx.quadraticCurveTo(79, 238, 104, 322);
  ctx.stroke();

  ctx.globalAlpha = 0.05;
  for (let i = 0; i < 320; i++) {
    ctx.fillStyle = i % 2 ? '#fff' : '#000';
    ctx.fillRect((i * 67) % 360, (i * 139) % 440, 1.4, 1.4);
  }
  ctx.globalAlpha = 1;

  finishPortrait(ctx, {
    eyes: [[153, 219], [215, 219]],
    hairLight: 'rgba(248,243,226,.34)',
    rim: 'rgba(255,202,148,.3)',
    warmWash: 'rgba(255,196,142,.16)',
    coolWash: 'rgba(118,182,175,.14)',
    shoulder: 'rgba(230,235,225,.14)'
  });
  return c.toDataURL('image/jpeg', 0.92);
}

function addFaceAccents(body, x, y, z, browColor, noseColor, blushColor = null) {
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xfff7e4, toneMapped: false });
  [-x, x].forEach((ex) => {
    addMesh(body, new THREE.SphereGeometry(0.0042, 6, 4), glintMat, ex + 0.004, y + 0.003, z + 0.004, false);
    const brow = addMesh(body, new THREE.BoxGeometry(0.034, 0.0045, 0.005), browColor, ex, y + 0.032, z + 0.002, false);
    brow.rotation.z = ex < 0 ? -0.07 : 0.07;
    addMesh(body, new THREE.BoxGeometry(0.024, 0.0026, 0.004), browColor, ex, y - 0.014, z + 0.002, false);
  });
  const nose = addMesh(body, new THREE.SphereGeometry(0.006, 6, 4), noseColor, 0, y - 0.048, z + 0.002, false);
  nose.scale.set(0.65, 0.8, 0.5);
  if (blushColor) {
    const blushMat = new THREE.MeshBasicMaterial({ color: blushColor, transparent: true, opacity: 0.2 });
    [-x * 1.85, x * 1.85].forEach((ex) => {
      const blush = addMesh(body, new THREE.CircleGeometry(0.018, 8), blushMat, ex, y - 0.03, z + 0.002, false);
      blush.scale.set(1, 0.52, 1);
    });
  }
}

/* ---------------- Miwako ---------------- */

const ENTRY_FROM = new THREE.Vector3(2.32, 0.17, 2.54);
const ENTRY_TO = new THREE.Vector3(1.0, 0.17, 1.45);

function buildMiwako() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const skin = toon(0xecc8b1);
  const skinShade = toon(0xd2a88f);
  const coat = toon(0x263d49);
  const coatLight = toon(0x345766);
  const tights = toon(0x1b2128);
  const shoe = toon(0x20242a);
  const hair = toon(0x2d2630);
  const scarf = toon(0xcf6a5b);
  const leather = toon(0x503d34);
  const metal = toon(0x89949b);

  // tights
  [-0.085, 0.085].forEach((x) => {
    addMesh(body, new THREE.CylinderGeometry(0.05, 0.064, 0.52, 8), tights, x, 0.4, 0);
  });

  // shoes
  [-0.085, 0.085].forEach((x) => {
    const s = addMesh(body, new THREE.BoxGeometry(0.13, 0.075, 0.25), shoe, x, 0.075, 0.035);
    s.geometry.translate(0, 0, 0.02);
  });

  // coat
  const coatMesh = addMesh(body, new THREE.CylinderGeometry(0.205, 0.29, 0.62, 10), coat, 0, 0.92, 0);
  addOutline(coatMesh, 1.024);
  addMesh(body, new THREE.CylinderGeometry(0.284, 0.29, 0.055, 10), coatLight, 0, 0.63, 0);
  addMesh(body, new THREE.CylinderGeometry(0.235, 0.25, 0.055, 10), coatLight, 0, 0.76, 0);

  // neck + head
  addMesh(body, new THREE.CylinderGeometry(0.047, 0.055, 0.10, 8), skinShade, 0, 1.28, 0.01);
  const head = addMesh(body, new THREE.SphereGeometry(0.142, 16, 12), skin, 0, 1.42, 0.025);
  head.scale.set(1.0, 1.1, 0.96);
  addOutline(head, 1.025);

  // hair: top cap, back mass and a soft fringe that leaves the face visible
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.154, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.43),
    hair
  );
  hairCap.position.set(0, 1.435, 0.005);
  hairCap.scale.set(1.02, 1.02, 1.0);
  hairCap.castShadow = true;
  body.add(hairCap);
  addOutline(hairCap, 1.025);

  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.152, 14, 10), hair);
  backHair.position.set(0, 1.41, -0.05);
  backHair.scale.set(1.04, 1.04, 0.9);
  backHair.castShadow = true;
  body.add(backHair);

  // bun and side strands
  addMesh(body, new THREE.SphereGeometry(0.075, 10, 8), hair, 0, 1.53, -0.14);
  addMesh(body, new THREE.SphereGeometry(0.055, 8, 6), hair, -0.115, 1.35, -0.015);
  addMesh(body, new THREE.SphereGeometry(0.055, 8, 6), hair, 0.115, 1.35, -0.015);
  // soft fringe
  [
    [-0.075, 1.50, 0.115, -0.25],
    [0.0, 1.505, 0.13, 0.05],
    [0.075, 1.497, 0.112, 0.28]
  ].forEach(([x, y, z, rz]) => {
    const bang = addMesh(body, new THREE.SphereGeometry(0.052, 8, 6), hair, x, y, z);
    bang.scale.set(0.9, 0.65, 0.42);
    bang.rotation.z = rz;
  });

  // face details, just proud of the skin surface
  [-0.047, 0.047].forEach((x) => {
    const eye = addMesh(body, new THREE.SphereGeometry(0.013, 7, 5), toon(0x3a3032), x, 1.43, 0.165, false);
    eye.scale.set(1, 0.58, 0.42);
  });
  addMesh(body, new THREE.BoxGeometry(0.035, 0.006, 0.006), toon(0x9c5e57), 0, 1.355, 0.166, false);
  addFaceAccents(body, 0.047, 1.43, 0.165, toon(0x3a3032), toon(0xd3a68e), 0xc97f73);
  // hair clip
  addMesh(body, new THREE.BoxGeometry(0.035, 0.014, 0.012), toon(0xc7a45d), 0.105, 1.50, 0.09, false);

  // scarf
  const scarfRing = addMesh(body, new THREE.CylinderGeometry(0.145, 0.16, 0.075, 10), scarf, 0, 1.255, 0.005);
  addMesh(body, new THREE.BoxGeometry(0.075, 0.29, 0.035), scarf, -0.035, 1.12, 0.18);
  // scarf fringe and coat buttons
  [-0.07, -0.02, 0.03].forEach((x) => {
    addMesh(body, new THREE.BoxGeometry(0.012, 0.06, 0.018), scarf, x, 0.99, 0.19, false);
  });
  [1.06, 0.98, 0.9].forEach((y) => {
    addMesh(body, new THREE.SphereGeometry(0.013, 7, 5), toon(0x2c3437), 0, y, 0.238, false);
  });

  // shoulders / arms
  addMesh(body, new THREE.SphereGeometry(0.19, 10, 8), coat, 0, 1.17, 0).scale.set(1.0, 0.46, 0.66);
  const leftShoulder = new THREE.Vector3(-0.19, 1.16, 0.02);
  const leftElbow = new THREE.Vector3(-0.255, 0.99, 0.075);
  const leftHand = new THREE.Vector3(-0.285, 0.82, 0.12);
  const rightShoulder = new THREE.Vector3(0.19, 1.16, 0.02);
  const rightElbow = new THREE.Vector3(0.27, 0.98, 0.09);
  const rightHand = new THREE.Vector3(0.28, 0.84, 0.15);
  limb(body, leftShoulder, leftElbow, 0.055, coat, 8);
  limb(body, leftElbow, leftHand, 0.048, coatLight, 8);
  limb(body, rightShoulder, rightElbow, 0.055, coat, 8);
  limb(body, rightElbow, rightHand, 0.048, coatLight, 8);
  addMesh(body, new THREE.SphereGeometry(0.038, 8, 6), skin, leftHand.x, leftHand.y, leftHand.z);
  addMesh(body, new THREE.SphereGeometry(0.038, 8, 6), skin, rightHand.x, rightHand.y, rightHand.z);

  // bag
  addMesh(body, new THREE.BoxGeometry(0.17, 0.21, 0.07), leather, 0.29, 0.82, -0.06);
  limb(body, new THREE.Vector3(0.16, 1.16, -0.12), new THREE.Vector3(0.27, 0.95, -0.09), 0.012, leather, 5);

  // broken clear umbrella at her side
  const broken = new THREE.Group();
  body.add(broken);
  const shaftA = new THREE.Vector3(-0.29, 0.22, 0.12);
  const shaftB = new THREE.Vector3(-0.35, 1.25, -0.02);
  limb(broken, shaftA, shaftB, 0.011, metal, 6);
  const canopyMat = new THREE.MeshBasicMaterial({
    color: 0x9bc4cf,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false
  });
  const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.58, 9, 1, true), canopyMat);
  canopy.position.set(-0.335, 0.97, 0.035);
  canopy.rotation.z = 0.10;
  broken.add(canopy);
  // one bent rib
  limb(broken, new THREE.Vector3(-0.31, 0.90, 0.03), new THREE.Vector3(-0.50, 0.79, 0.18), 0.008, metal, 4);
  // handle
  limb(broken, new THREE.Vector3(-0.29, 0.23, 0.12), new THREE.Vector3(-0.23, 0.17, 0.16), 0.015, leather, 6);

  // coffee can, hidden until served
  const coffee = new THREE.Group();
  body.add(coffee);
  coffee.position.set(0.225, 1.00, 0.22);
  const canMat = toon(0xe7e0d0);
  addMesh(coffee, new THREE.CylinderGeometry(0.034, 0.034, 0.095, 12), canMat, 0, 0, 0);
  addMesh(coffee, new THREE.CylinderGeometry(0.034, 0.034, 0.034, 12), toon(0xc95d4f), 0, 0.002, 0);
  addMesh(coffee, new THREE.CylinderGeometry(0.0345, 0.0345, 0.007, 12), toon(0xb8c2c1), 0, 0.053, 0);
  coffee.visible = false;
  coffee.scale.setScalar(0.001);

  // spare store umbrella, hidden until lent
  const spare = new THREE.Group();
  body.add(spare);
  spare.position.set(-0.34, 0, 0.04);
  spare.visible = false;
  const spareMat = toon(0x284b53);
  limb(spare, new THREE.Vector3(0, 0.18, 0), new THREE.Vector3(0, 1.25, 0), 0.012, metal, 6);
  const spareCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.105, 0.62, 9, 1, true), spareMat);
  spareCanopy.position.set(0, 0.98, 0);
  spareCanopy.castShadow = true;
  spare.add(spareCanopy);
  limb(spare, new THREE.Vector3(0, 0.21, 0), new THREE.Vector3(-0.055, 0.14, 0.035), 0.017, leather, 6);
  addMesh(spare, new THREE.BoxGeometry(0.025, 0.08, 0.014), toon(0xe9d6b3), 0, 1.19, 0.07, false);

  // grounding shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.0, 0.72),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.45,
      depthWrite: false
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.005;
  root.add(shadow);

  root.position.copy(ENTRY_FROM);
  root.rotation.y = -2.0;
  root.visible = false;
  root.name = 'miwako';

  return { root, body, coffee, broken, spare };
}

function buildKoharu() {
  const body = new THREE.Group();

  const skin = toon(0xf0ceb9);
  const skinShade = toon(0xdab098);
  const blouse = toon(0xe7e0d1);
  const navy = toon(0x283d4c);
  const navyLight = toon(0x365a6b);
  const skirt = toon(0x2c4050);
  const sock = toon(0x1b232b);
  const shoe = toon(0x3a2c28);
  const hair = toon(0x4b362f);
  const ribbon = toon(0xc84e4c);
  const yellow = toon(0xd3ad4e);
  const tan = toon(0x987b5a);

  // socks and shoes
  [-0.075, 0.075].forEach((x) => {
    addMesh(body, new THREE.CylinderGeometry(0.043, 0.052, 0.34, 8), sock, x, 0.25, 0);
    addMesh(body, new THREE.BoxGeometry(0.12, 0.07, 0.21), shoe, x, 0.06, 0.025);
  });

  // pleated school skirt
  const skirtMesh = addMesh(body, new THREE.CylinderGeometry(0.19, 0.27, 0.27, 12), skirt, 0, 0.55, 0);
  addOutline(skirtMesh, 1.026);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    const pleat = addMesh(
      body,
      new THREE.BoxGeometry(0.025, 0.235, 0.012),
      i % 2 ? navyLight : navy,
      Math.cos(a) * 0.215,
      0.55,
      Math.sin(a) * 0.215
    );
    pleat.rotation.y = -a;
    pleat.rotation.z = 0.12;
  }

  // blouse
  const blouseMesh = addMesh(body, new THREE.CylinderGeometry(0.175, 0.205, 0.34, 10), blouse, 0, 0.84, 0);
  addOutline(blouseMesh, 1.025);
  // sailor collar with white piping
  addMesh(body, new THREE.BoxGeometry(0.32, 0.07, 0.19), navy, 0, 1.0, -0.02);
  addMesh(body, new THREE.BoxGeometry(0.27, 0.12, 0.035), navy, 0, 0.98, 0.17);
  addMesh(body, new THREE.BoxGeometry(0.27, 0.012, 0.04), blouse, 0, 0.923, 0.173, false);
  [-0.115, 0.115].forEach((x) => {
    addMesh(body, new THREE.BoxGeometry(0.01, 0.12, 0.04), blouse, x, 0.98, 0.174, false);
  });
  // red neck ribbon
  addMesh(body, new THREE.BoxGeometry(0.07, 0.10, 0.03), ribbon, 0, 1.03, 0.19);
  addMesh(body, new THREE.BoxGeometry(0.05, 0.13, 0.025), ribbon, -0.05, 0.98, 0.21).rotation.z = -0.35;
  addMesh(body, new THREE.BoxGeometry(0.05, 0.13, 0.025), ribbon, 0.05, 0.98, 0.21).rotation.z = 0.35;

  // neck and head
  addMesh(body, new THREE.CylinderGeometry(0.042, 0.05, 0.09, 8), skinShade, 0, 1.06, 0.01);
  const head = addMesh(body, new THREE.SphereGeometry(0.132, 16, 12), skin, 0, 1.21, 0.018);
  head.scale.set(1, 1.06, 0.96);
  addOutline(head, 1.026);

  // hair
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.144, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.46),
    hair
  );
  hairCap.position.set(0, 1.225, 0.0);
  hairCap.scale.set(1.02, 1.0, 1.0);
  body.add(hairCap);
  addOutline(hairCap, 1.025);
  const backHair = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), hair);
  backHair.position.set(0, 1.2, -0.045);
  backHair.scale.set(1.02, 1.02, 0.9);
  body.add(backHair);
  addMesh(body, new THREE.SphereGeometry(0.05, 8, 6), hair, -0.1, 1.15, -0.02);
  addMesh(body, new THREE.SphereGeometry(0.05, 8, 6), hair, 0.1, 1.15, -0.02);
  [
    [-0.065, 1.285, 0.11, -0.2],
    [0, 1.29, 0.12, 0],
    [0.065, 1.283, 0.11, 0.2]
  ].forEach(([x, y, z, rz]) => {
    const bang = addMesh(body, new THREE.SphereGeometry(0.045, 8, 6), hair, x, y, z);
    bang.scale.set(0.92, 0.62, 0.4);
    bang.rotation.z = rz;
  });
  // red ribbon at the side of the bob
  addMesh(body, new THREE.BoxGeometry(0.07, 0.05, 0.025), ribbon, 0.115, 1.26, 0.07).rotation.z = 0.35;
  addMesh(body, new THREE.BoxGeometry(0.045, 0.10, 0.02), ribbon, 0.14, 1.22, 0.06).rotation.z = 0.5;

  // face
  [-0.042, 0.042].forEach((x) => {
    const eye = addMesh(body, new THREE.SphereGeometry(0.012, 7, 5), toon(0x3b2f31), x, 1.215, 0.145, false);
    eye.scale.set(1, 0.62, 0.42);
  });
  addMesh(body, new THREE.BoxGeometry(0.028, 0.006, 0.006), toon(0x9c5e57), 0, 1.155, 0.146, false);
  addFaceAccents(body, 0.042, 1.215, 0.145, toon(0x3b2f31), toon(0xd7ad96), null);
  // tiny blush
  const blushMat = new THREE.MeshBasicMaterial({ color: 0xc97f73, transparent: true, opacity: 0.22 });
  addMesh(body, new THREE.CircleGeometry(0.018, 8), blushMat, -0.075, 1.17, 0.14, false).scale.set(1, 0.55, 1);
  addMesh(body, new THREE.CircleGeometry(0.018, 8), blushMat, 0.075, 1.17, 0.14, false).scale.set(1, 0.55, 1);

  // arms
  addMesh(body, new THREE.SphereGeometry(0.17, 10, 8), blouse, 0, 1.0, 0).scale.set(1.0, 0.44, 0.65);
  const leftShoulder = new THREE.Vector3(-0.17, 0.99, 0.01);
  const leftElbow = new THREE.Vector3(-0.23, 0.84, 0.08);
  const leftHand = new THREE.Vector3(-0.25, 0.7, 0.12);
  const rightShoulder = new THREE.Vector3(0.17, 0.99, 0.01);
  const rightElbow = new THREE.Vector3(0.23, 0.84, 0.08);
  const rightHand = new THREE.Vector3(0.25, 0.7, 0.13);
  limb(body, leftShoulder, leftElbow, 0.046, blouse, 8);
  limb(body, leftElbow, leftHand, 0.04, skin, 8);
  limb(body, rightShoulder, rightElbow, 0.046, blouse, 8);
  limb(body, rightElbow, rightHand, 0.04, skin, 8);
  addMesh(body, new THREE.SphereGeometry(0.034, 8, 6), skin, leftHand.x, leftHand.y, leftHand.z);
  addMesh(body, new THREE.SphereGeometry(0.034, 8, 6), skin, rightHand.x, rightHand.y, rightHand.z);

  // yellow closed umbrella at her side
  const umbrella = new THREE.Group();
  body.add(umbrella);
  limb(umbrella, new THREE.Vector3(-0.28, 0.13, 0.08), new THREE.Vector3(-0.33, 1.05, 0.02), 0.009, toon(0x6d7473), 6);
  const umbrellaCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.56, 9, 1, true), yellow);
  umbrellaCanopy.position.set(-0.31, 0.76, 0.05);
  umbrellaCanopy.rotation.z = 0.08;
  umbrellaCanopy.castShadow = true;
  umbrella.add(umbrellaCanopy);
  limb(umbrella, new THREE.Vector3(-0.28, 0.14, 0.08), new THREE.Vector3(-0.22, 0.08, 0.12), 0.014, tan, 6);

  // tote bag
  addMesh(body, new THREE.BoxGeometry(0.17, 0.2, 0.08), tan, 0.27, 0.63, -0.08);
  limb(body, new THREE.Vector3(0.15, 0.98, -0.12), new THREE.Vector3(0.26, 0.76, -0.1), 0.011, tan, 5);

  // pudding prop, revealed after finding one
  const pudding = new THREE.Group();
  body.add(pudding);
  pudding.position.set(0.24, 0.83, 0.2);
  pudding.visible = false;
  addMesh(pudding, new THREE.CylinderGeometry(0.045, 0.038, 0.075, 10), toon(0xf2e5ca), 0, 0, 0);
  addMesh(pudding, new THREE.CylinderGeometry(0.044, 0.044, 0.018, 10), toon(0xb97b45), 0, 0.046, 0);
  addMesh(pudding, new THREE.CylinderGeometry(0.012, 0.012, 0.07, 6), toon(0xd0b35f), 0, 0.09, -0.005);

  // candle prop, revealed after finding one
  const candle = new THREE.Group();
  body.add(candle);
  candle.position.set(-0.23, 0.88, 0.19);
  candle.visible = false;
  addMesh(candle, new THREE.CylinderGeometry(0.013, 0.015, 0.13, 8), toon(0xf0d9ac), 0, 0, 0);
  addMesh(candle, new THREE.SphereGeometry(0.018, 7, 5), new THREE.MeshBasicMaterial({ color: 0xffc36e, toneMapped: false }), 0, 0.077, 0);

  return { body, umbrella, pudding, candle };
}

function buildSato() {
  const body = new THREE.Group();

  const skin = toon(0xd7aa8f);
  const skinShade = toon(0xbc9077);
  const jacket = toon(0x283e4b);
  const jacketLight = toon(0x365663);
  const pants = toon(0x1d2a32);
  const boot = toon(0x1b1a1b);
  const cap = toon(0x1e303b);
  const hair = toon(0x252226);
  const reflective = toon(0xd6c7a5);
  const orange = toon(0xc9814f);
  const paper = toon(0xe9dfcd);

  // boots
  [-0.1, 0.1].forEach((x) => {
    addMesh(body, new THREE.BoxGeometry(0.15, 0.09, 0.25), boot, x, 0.06, 0.035);
    addMesh(body, new THREE.CylinderGeometry(0.06, 0.07, 0.34, 8), pants, x, 0.28, 0);
  });

  // work trousers
  addMesh(body, new THREE.CylinderGeometry(0.19, 0.22, 0.48, 10), pants, 0, 0.64, 0);
  // delivery jacket
  const torso = addMesh(body, new THREE.CylinderGeometry(0.225, 0.29, 0.62, 10), jacket, 0, 1.08, 0);
  addOutline(torso, 1.025);
  // zip and reflective stripes
  addMesh(body, new THREE.BoxGeometry(0.018, 0.5, 0.02), jacketLight, 0, 1.1, 0.265);
  addMesh(body, new THREE.BoxGeometry(0.45, 0.055, 0.02), reflective, 0, 0.93, 0.272);
  addMesh(body, new THREE.BoxGeometry(0.45, 0.025, 0.022), orange, 0, 0.995, 0.273);
  // shoulder panel
  addMesh(body, new THREE.SphereGeometry(0.22, 10, 8), jacketLight, 0, 1.34, 0).scale.set(1.0, 0.4, 0.66);

  // neck and head
  addMesh(body, new THREE.CylinderGeometry(0.05, 0.06, 0.1, 8), skinShade, 0, 1.44, 0.01);
  const head = addMesh(body, new THREE.SphereGeometry(0.14, 16, 12), skin, 0, 1.58, 0.018);
  head.scale.set(1, 1.02, 0.96);
  addOutline(head, 1.025);

  // short hair
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.148, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.48),
    hair
  );
  hairCap.position.set(0, 1.59, 0.0);
  hairCap.scale.set(1.02, 0.9, 1.0);
  body.add(hairCap);
  addOutline(hairCap, 1.025);
  addMesh(body, new THREE.BoxGeometry(0.03, 0.11, 0.03), hair, -0.13, 1.53, 0.0);
  addMesh(body, new THREE.BoxGeometry(0.03, 0.11, 0.03), hair, 0.13, 1.53, 0.0);

  // cap
  const capGroup = new THREE.Group();
  body.add(capGroup);
  addMesh(capGroup, new THREE.CylinderGeometry(0.15, 0.16, 0.09, 14), cap, 0, 1.7, 0);
  addMesh(capGroup, new THREE.BoxGeometry(0.28, 0.025, 0.17), cap, 0, 1.66, 0.09);
  addMesh(capGroup, new THREE.BoxGeometry(0.15, 0.018, 0.02), reflective, 0, 1.68, 0.17);
  addMesh(capGroup, new THREE.BoxGeometry(0.045, 0.045, 0.012), toon(0xd5b35e), 0, 1.7, 0.176, false).rotation.z = Math.PI / 4;
  capGroup.rotation.z = -0.06;

  // face: tired but kind
  [-0.045, 0.045].forEach((x) => {
    const eye = addMesh(body, new THREE.SphereGeometry(0.011, 7, 5), toon(0x382e2e), x, 1.585, 0.155, false);
    eye.scale.set(1, 0.55, 0.4);
  });
  addMesh(body, new THREE.BoxGeometry(0.032, 0.006, 0.006), toon(0x8e5450), 0, 1.505, 0.157, false);
  addFaceAccents(body, 0.045, 1.585, 0.155, toon(0x3b3031), toon(0xc39179), null);
  // slight stubble suggestion
  addMesh(body, new THREE.BoxGeometry(0.11, 0.017, 0.008), toon(0x8f7667), 0, 1.47, 0.148, false);

  // arms
  const leftShoulder = new THREE.Vector3(-0.23, 1.33, 0.02);
  const leftElbow = new THREE.Vector3(-0.31, 1.12, 0.08);
  const leftHand = new THREE.Vector3(-0.32, 0.9, 0.14);
  const rightShoulder = new THREE.Vector3(0.23, 1.33, 0.02);
  const rightElbow = new THREE.Vector3(0.3, 1.13, 0.08);
  const rightHand = new THREE.Vector3(0.31, 0.92, 0.15);
  limb(body, leftShoulder, leftElbow, 0.062, jacket, 8);
  limb(body, leftElbow, leftHand, 0.052, jacketLight, 8);
  limb(body, rightShoulder, rightElbow, 0.062, jacket, 8);
  limb(body, rightElbow, rightHand, 0.052, jacketLight, 8);
  addMesh(body, new THREE.SphereGeometry(0.042, 8, 6), skin, leftHand.x, leftHand.y, leftHand.z);
  addMesh(body, new THREE.SphereGeometry(0.042, 8, 6), skin, rightHand.x, rightHand.y, rightHand.z);

  // oden bowl, hidden until served
  const oden = new THREE.Group();
  body.add(oden);
  oden.position.set(0.23, 0.83, 0.24);
  oden.visible = false;
  addMesh(oden, new THREE.CylinderGeometry(0.075, 0.055, 0.07, 12), toon(0xdccaa7), 0, 0, 0);
  addMesh(oden, new THREE.CylinderGeometry(0.065, 0.065, 0.015, 12), toon(0xa87a45), 0, 0.04, 0);
  for (let i = 0; i < 4; i++) {
    const food = addMesh(
      oden,
      new THREE.CylinderGeometry(0.019, 0.023, 0.035, 6),
      toon([0xe6d1a0, 0xb97a48, 0xe2b75d, 0xa9b597][i]),
      -0.035 + i * 0.024,
      0.052,
      0.005 + (i % 2) * 0.018
    );
    food.rotation.z = 0.2;
  }

  // tea cup, hidden until served
  const tea = new THREE.Group();
  body.add(tea);
  tea.position.set(-0.25, 0.84, 0.24);
  tea.visible = false;
  addMesh(tea, new THREE.CylinderGeometry(0.04, 0.032, 0.085, 10), paper, 0, 0, 0);
  addMesh(tea, new THREE.CylinderGeometry(0.033, 0.033, 0.01, 10), toon(0x7e5b37), 0, 0.048, 0);
  const steam = addMesh(tea, new THREE.SphereGeometry(0.03, 6, 4), new THREE.MeshBasicMaterial({
    color: 0xffeecc,
    transparent: true,
    opacity: 0.12,
    depthWrite: false
  }), 0, 0.13, 0, false);
  steam.scale.set(0.7, 1.6, 0.7);

  // optional paper bag for his daughter
  const snack = new THREE.Group();
  body.add(snack);
  snack.position.set(0.28, 0.82, 0.07);
  snack.visible = false;
  addMesh(snack, new THREE.BoxGeometry(0.14, 0.18, 0.07), paper, 0, 0, 0);
  addMesh(snack, new THREE.BoxGeometry(0.14, 0.025, 0.075), toon(0xc8b28a), 0, 0.1, 0);
  addMesh(snack, new THREE.BoxGeometry(0.05, 0.02, 0.01), orange, 0, -0.01, 0.04);

  return { body, oden, tea, snack };
}

function buildChiyo() {
  const body = new THREE.Group();

  const skin = toon(0xe4c1ab);
  const skinShade = toon(0xcba38d);
  const cardigan = toon(0x71655e);
  const cardiganLight = toon(0x8b7b6e);
  const skirt = toon(0x3d4142);
  const shoe = toon(0x362b27);
  const hair = toon(0xa5a49f);
  const scarf = toon(0xa75e57);
  const blouse = toon(0xd8c9b2);
  const umbrellaPink = toon(0xc98983);
  const tan = toon(0x9a7c5b);

  // shoes + skirt
  [-0.075, 0.075].forEach((x) => {
    addMesh(body, new THREE.BoxGeometry(0.13, 0.07, 0.21), shoe, x, 0.06, 0.02);
    addMesh(body, new THREE.CylinderGeometry(0.045, 0.055, 0.3, 8), toon(0x5d5550), x, 0.23, 0);
  });
  const skirtMesh = addMesh(body, new THREE.CylinderGeometry(0.18, 0.27, 0.58, 10), skirt, 0, 0.57, 0);
  addOutline(skirtMesh, 1.026);
  // cardigan
  const torso = addMesh(body, new THREE.CylinderGeometry(0.17, 0.22, 0.48, 10), cardigan, 0, 0.98, 0);
  addOutline(torso, 1.025);
  addMesh(body, new THREE.CylinderGeometry(0.2, 0.2, 0.06, 10), cardiganLight, 0, 0.76, 0);
  addMesh(body, new THREE.BoxGeometry(0.018, 0.4, 0.02), cardiganLight, 0, 1.0, 0.205);
  [1.08, 0.99, 0.9].forEach((y) => {
    addMesh(body, new THREE.SphereGeometry(0.012, 7, 5), toon(0x4f4741), 0.07, y, 0.214, false);
  });
  // blouse and scarf
  addMesh(body, new THREE.CylinderGeometry(0.11, 0.13, 0.09, 10), blouse, 0, 1.22, 0);
  addMesh(body, new THREE.BoxGeometry(0.16, 0.08, 0.03), scarf, 0, 1.2, 0.17);
  addMesh(body, new THREE.BoxGeometry(0.07, 0.2, 0.025), scarf, -0.03, 1.09, 0.19);

  // neck and head, slightly stooped
  addMesh(body, new THREE.CylinderGeometry(0.04, 0.05, 0.08, 8), skinShade, 0, 1.27, 0.02);
  const head = addMesh(body, new THREE.SphereGeometry(0.13, 16, 12), skin, 0, 1.4, 0.035);
  head.scale.set(1, 1.02, 0.95);
  addOutline(head, 1.026);

  // silver hair and bun
  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.142, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5),
    hair
  );
  hairCap.position.set(0, 1.41, 0.005);
  hairCap.scale.set(1.02, 0.95, 1.0);
  body.add(hairCap);
  addOutline(hairCap, 1.025);
  addMesh(body, new THREE.SphereGeometry(0.075, 10, 8), hair, 0, 1.51, -0.12);
  addMesh(body, new THREE.SphereGeometry(0.05, 8, 6), hair, -0.105, 1.32, -0.02);
  addMesh(body, new THREE.SphereGeometry(0.05, 8, 6), hair, 0.105, 1.32, -0.02);

  // face
  [-0.042, 0.042].forEach((x) => {
    addMesh(body, new THREE.SphereGeometry(0.01, 7, 5), toon(0x473a34), x, 1.4, 0.153, false).scale.set(1, 0.6, 0.4);
  });
  addMesh(body, new THREE.BoxGeometry(0.026, 0.005, 0.005), toon(0x915b55), 0, 1.33, 0.155, false);
  addFaceAccents(body, 0.042, 1.4, 0.153, toon(0x5b514b), toon(0xd2ab95), 0xc98578);
  // round glasses
  const frameMat = toon(0x8a7b69);
  [-0.045, 0.045].forEach((x) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 4, 12), frameMat);
    ring.position.set(x, 1.4, 0.16);
    ring.scale.y = 0.8;
    body.add(ring);
  });
  addMesh(body, new THREE.BoxGeometry(0.035, 0.006, 0.006), frameMat, 0, 1.4, 0.16, false);

  // arms
  const leftShoulder = new THREE.Vector3(-0.18, 1.17, 0.02);
  const leftElbow = new THREE.Vector3(-0.25, 0.98, 0.08);
  const leftHand = new THREE.Vector3(-0.26, 0.79, 0.12);
  const rightShoulder = new THREE.Vector3(0.18, 1.17, 0.02);
  const rightElbow = new THREE.Vector3(0.25, 0.98, 0.08);
  const rightHand = new THREE.Vector3(0.26, 0.79, 0.13);
  limb(body, leftShoulder, leftElbow, 0.05, cardigan, 8);
  limb(body, leftElbow, leftHand, 0.042, cardiganLight, 8);
  limb(body, rightShoulder, rightElbow, 0.05, cardigan, 8);
  limb(body, rightElbow, rightHand, 0.042, cardiganLight, 8);
  addMesh(body, new THREE.SphereGeometry(0.033, 8, 6), skin, leftHand.x, leftHand.y, leftHand.z);
  addMesh(body, new THREE.SphereGeometry(0.033, 8, 6), skin, rightHand.x, rightHand.y, rightHand.z);

  // old floral umbrella at her side
  const umbrella = new THREE.Group();
  body.add(umbrella);
  limb(umbrella, new THREE.Vector3(-0.26, 0.15, 0.08), new THREE.Vector3(-0.31, 1.08, 0.0), 0.009, toon(0x70706a), 6);
  const umbrellaCanopy = new THREE.Mesh(new THREE.ConeGeometry(0.095, 0.55, 10, 1, true), umbrellaPink);
  umbrellaCanopy.position.set(-0.3, 0.8, 0.03);
  umbrellaCanopy.rotation.z = 0.12;
  umbrellaCanopy.castShadow = true;
  umbrella.add(umbrellaCanopy);
  // a few flower dots on the umbrella
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    addMesh(umbrella, new THREE.SphereGeometry(0.012, 6, 5), toon(0xf1e0c8), -0.3 + Math.cos(a) * 0.07, 0.8 + Math.sin(a) * 0.2, 0.03 + Math.sin(a) * 0.07, false);
  }
  // bent rib
  limb(umbrella, new THREE.Vector3(-0.28, 0.86, 0.03), new THREE.Vector3(-0.44, 0.74, 0.18), 0.006, toon(0x77736b), 4);

  // shopping tote
  addMesh(body, new THREE.BoxGeometry(0.2, 0.23, 0.09), tan, 0.28, 0.58, -0.05);
  limb(body, new THREE.Vector3(0.15, 0.94, -0.12), new THREE.Vector3(0.26, 0.7, -0.1), 0.011, tan, 5);

  // milk carton and cat food, hidden until found
  const milk = new THREE.Group();
  body.add(milk);
  milk.position.set(0.24, 0.78, 0.2);
  milk.visible = false;
  addMesh(milk, new THREE.BoxGeometry(0.07, 0.12, 0.07), toon(0xf4efe3), 0, 0, 0);
  addMesh(milk, new THREE.BoxGeometry(0.055, 0.035, 0.055), toon(0x3b6d70), 0, 0.075, 0);
  addMesh(milk, new THREE.BoxGeometry(0.04, 0.04, 0.005), toon(0x4c8b89), 0, 0.01, 0.038);

  const catFood = new THREE.Group();
  body.add(catFood);
  catFood.position.set(-0.24, 0.76, 0.2);
  catFood.visible = false;
  addMesh(catFood, new THREE.BoxGeometry(0.13, 0.18, 0.06), toon(0x3c6c74), 0, 0, 0);
  addMesh(catFood, new THREE.BoxGeometry(0.085, 0.06, 0.01), toon(0xd8c58e), 0, 0.02, 0.033);
  addMesh(catFood, new THREE.SphereGeometry(0.035, 8, 6), toon(0xe1c78e), 0.055, -0.02, 0.035, false);

  return { body, umbrella, milk, catFood };
}

const miwako = buildMiwako();
const koharu = buildKoharu();
const sato = buildSato();
const chiyo = buildChiyo();
koharu.body.visible = false;
sato.body.visible = false;
chiyo.body.visible = false;
miwako.root.add(koharu.body);
miwako.root.add(sato.body);
miwako.root.add(chiyo.body);
miwako.koharu = koharu;
miwako.sato = sato;
miwako.chiyo = chiyo;
state.activeBody = miwako.body;
world.add(miwako.root);

/* ---------------- warm steam above the oden bowl ---------------- */

const steamTex = (() => {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 34, 1, 32, 32, 31);
  g.addColorStop(0, 'rgba(255,245,222,.8)');
  g.addColorStop(0.45, 'rgba(255,233,198,.3)');
  g.addColorStop(1, 'rgba(255,225,190,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();
steamTex.colorSpace = THREE.SRGBColorSpace;

const steamGroup = new THREE.Group();
sato.body.add(steamGroup);
steamGroup.position.set(0.23, 0.94, 0.25);
steamGroup.visible = false;
const steamSprites = [];
for (let i = 0; i < 7; i++) {
  const material = new THREE.SpriteMaterial({
    map: steamTex,
    color: 0xffe8c8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    toneMapped: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(0.045, 0.09, 1);
  sprite.userData.life = i / 7;
  sprite.userData.swing = Math.random() * Math.PI * 2;
  steamGroup.add(sprite);
  steamSprites.push(sprite);
}
miwako.root.traverse((o) => {
  if (o.isMesh) {
    o.castShadow = true;
    o.receiveShadow = true;
  }
});

// Warm fill for the under-awning visitor; keeps her readable against the dark coat.
const visitorLight = new THREE.PointLight(0xffd3a0, 6.5, 3.4, 2);
visitorLight.position.set(1.35, 2.1, 1.65);
scene.add(visitorLight);

// A very soft cool rim from the street side.
const visitorRim = new THREE.PointLight(0x7fb9cd, 3.2, 2.8, 2);
visitorRim.position.set(1.65, 1.0, 0.55);
scene.add(visitorRim);

const MOODS = {
  1: {
    key: 0xffd3a0, keyI: 6.4, rim: 0x7fb9cd, rimI: 3.0,
    exposure: 1.16, fog: 0x0a1222, rain: 0.72
  },
  2: {
    key: 0xffcf9b, keyI: 6.1, rim: 0x8bb6c6, rimI: 2.7,
    exposure: 1.14, fog: 0x0b1320, rain: 0.79
  },
  3: {
    key: 0xffd8ae, keyI: 5.8, rim: 0x8eaec5, rimI: 2.4,
    exposure: 1.12, fog: 0x0c1521, rain: 0.81
  },
  4: {
    key: 0xffe0c0, keyI: 5.4, rim: 0x9fb3c8, rimI: 2.1,
    exposure: 1.1, fog: 0x101a24, rain: 0.58
  },
  dawn: {
    key: 0xffe7cf, keyI: 5.1, rim: 0xbecfdf, rimI: 1.8,
    exposure: 1.14, fog: 0x1d2a3b, rain: 0
  }
};

function applyMood(act, dawnOnly = false) {
  const mood = MOODS[act] || MOODS[1];
  state.mood = mood;
  visitorLight.color.setHex(mood.key);
  visitorRim.color.setHex(mood.rim);
  if (!dawnOnly) {
    renderer.toneMappingExposure = mood.exposure;
    if (scene.fog) scene.fog.color.setHex(mood.fog);
  }
  gameAudio.setRain(mood.rain, 3.2);
}

/* ---------------- note / trace ---------------- */

const noteTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 360;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f2ead9';
  ctx.fillRect(0, 0, 512, 360);
  ctx.fillStyle = '#e6dcc8';
  ctx.fillRect(0, 330, 512, 30);
  ctx.strokeStyle = 'rgba(105,112,107,.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(56, 268);
  ctx.lineTo(392, 268);
  ctx.moveTo(56, 292);
  ctx.lineTo(324, 292);
  ctx.stroke();
  ctx.fillStyle = '#2f575a';
  ctx.font = '600 26px "Yu Gothic", "Noto Sans JP", sans-serif';
  ctx.fillText('HOSHI MART', 54, 56);
  ctx.fillStyle = '#6f6355';
  ctx.font = '20px "Yu Gothic", "Noto Sans JP", sans-serif';
  ctx.fillText('01:05', 386, 56);
  ctx.strokeStyle = '#c58d62';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, 78);
  ctx.lineTo(456, 78);
  ctx.stroke();
  ctx.fillStyle = '#3b4e4f';
  ctx.font = 'italic 34px "Yu Mincho", "Noto Serif JP", serif';
  ctx.fillText('温かいコーヒー、', 54, 170);
  ctx.font = 'italic 30px "Yu Mincho", "Noto Serif JP", serif';
  ctx.fillText('ありがとう。', 54, 218);
  ctx.font = 'italic 22px "Yu Mincho", "Noto Serif JP", serif';
  ctx.fillStyle = '#6c5f54';
  ctx.fillText('美咲', 380, 282);
  // little star
  ctx.save();
  ctx.translate(438, 285);
  ctx.fillStyle = '#d1a955';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const r = i % 2 === 0 ? 22 : 9;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return new THREE.CanvasTexture(c);
})();
noteTex.colorSpace = THREE.SRGBColorSpace;

const noteMat = new THREE.MeshBasicMaterial({
  map: noteTex,
  transparent: true,
  side: THREE.DoubleSide,
  depthWrite: false
});
const note = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.24), noteMat);
note.rotation.x = -Math.PI / 2;
note.rotation.z = -0.35;
note.position.set(0.29, 0.952, 0.16);
note.visible = false;
note.renderOrder = 4;
interactive.counter.add(note);

// empty coffee can on the counter at the end
const canTrace = new THREE.Group();
interactive.counter.add(canTrace);
canTrace.position.set(-0.18, 0.96, 0.13);
canTrace.visible = false;
addMesh(canTrace, new THREE.CylinderGeometry(0.034, 0.034, 0.095, 12), toon(0xe7e0d0), 0, 0, 0);
addMesh(canTrace, new THREE.CylinderGeometry(0.034, 0.034, 0.034, 12), toon(0xc95d4f), 0, 0.002, 0);
addMesh(canTrace, new THREE.CylinderGeometry(0.0345, 0.0345, 0.007, 12), toon(0xb8c2c1), 0, 0.053, 0);

// optional paper bag trace, left on the counter
const bagTrace = new THREE.Group();
interactive.counter.add(bagTrace);
bagTrace.position.set(0.06, 0.98, 0.3);
bagTrace.rotation.y = -0.4;
bagTrace.visible = false;
addMesh(bagTrace, new THREE.BoxGeometry(0.21, 0.27, 0.13), toon(0xd7c4a7), 0, 0, 0);
addMesh(bagTrace, new THREE.BoxGeometry(0.21, 0.035, 0.135), toon(0xbca889), 0, 0.14, 0);
addMesh(bagTrace, new THREE.BoxGeometry(0.08, 0.02, 0.015), toon(0xc45b4d), 0, 0.02, 0.071);

// Koharu's small hand-drawn sticker on the community board
const stickerTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  ctx.fillStyle = '#f7edda';
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e1c896';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(128, 128, 109, 0, Math.PI * 2);
  ctx.stroke();
  // little cake
  ctx.fillStyle = '#e4b85b';
  roundedRectPath(ctx, 68, 126, 120, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#f2dfc0';
  roundedRectPath(ctx, 68, 126, 120, 19, 9);
  ctx.fill();
  ctx.strokeStyle = '#c25b50';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(128, 108);
  ctx.lineTo(128, 70);
  ctx.stroke();
  ctx.fillStyle = '#ffd268';
  ctx.beginPath();
  ctx.ellipse(128, 63, 9, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#4d6b69';
  ctx.font = '700 19px "Yu Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HAPPY', 128, 210);
  ctx.fillText('BIRTHDAY', 128, 232);
  ctx.fillStyle = '#d7a84f';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 86, 128 + Math.sin(a) * 86, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(c);
})();
stickerTex.colorSpace = THREE.SRGBColorSpace;
const sticker = new THREE.Mesh(
  new THREE.PlaneGeometry(0.22, 0.22),
  new THREE.MeshBasicMaterial({
    map: stickerTex,
    transparent: true,
    side: THREE.DoubleSide,
    depthWrite: false,
    toneMapped: false
  })
);
sticker.position.set(1.258, 1.5, -3.53);
sticker.rotation.y = Math.PI / 2;
sticker.visible = false;
world.add(sticker);

// Sato's little origami crane, left on the counter
const crane = new THREE.Group();
interactive.counter.add(crane);
crane.position.set(0.01, 0.955, -0.03);
crane.rotation.y = 0.55;
crane.visible = false;
{
  const paperMat = toon(0xe9dfcc);
  const bodyMesh = addMesh(crane, new THREE.OctahedronGeometry(0.055, 0), paperMat, 0, 0.035, 0);
  bodyMesh.scale.set(0.85, 0.48, 1.35);
  // wings
  const wingGeo = new THREE.BufferGeometry();
  wingGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0.03, 0.03,
    -0.17, 0.12, -0.03,
    -0.045, 0.03, -0.05,
    0, 0.03, 0.03,
    0.17, 0.12, -0.03,
    0.045, 0.03, -0.05
  ], 3));
  wingGeo.computeVertexNormals();
  const wingMat = new THREE.MeshBasicMaterial({ color: 0xeee5d3, side: THREE.DoubleSide });
  crane.add(new THREE.Mesh(wingGeo, wingMat));
  // neck and head
  limb(crane, new THREE.Vector3(0, 0.03, 0.04), new THREE.Vector3(0, 0.12, 0.14), 0.009, paperMat, 4, false);
  addMesh(crane, new THREE.ConeGeometry(0.018, 0.065, 4), paperMat, 0, 0.13, 0.17).rotation.x = Math.PI / 2;
  const tailGeo = new THREE.BufferGeometry();
  tailGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    0, 0.03, -0.04,
    -0.055, 0.10, -0.15,
    0.055, 0.10, -0.15
  ], 3));
  tailGeo.computeVertexNormals();
  crane.add(new THREE.Mesh(tailGeo, wingMat));
}
// optional wrapped candy beside the crane
const candy = new THREE.Group();
interactive.counter.add(candy);
candy.position.set(-0.035, 0.955, 0.27);
candy.visible = false;
addMesh(candy, new THREE.SphereGeometry(0.035, 8, 6), toon(0xd7a94c), 0, 0.03, 0);
addMesh(candy, new THREE.ConeGeometry(0.03, 0.08, 6), toon(0xd7a94c), -0.055, 0.03, 0).rotation.z = Math.PI / 2;
addMesh(candy, new THREE.ConeGeometry(0.03, 0.08, 6), toon(0xd7a94c), 0.055, 0.03, 0).rotation.z = -Math.PI / 2;

// Chiyo's little dish of candy on the counter
const chiyoCandy = new THREE.Group();
interactive.counter.add(chiyoCandy);
chiyoCandy.position.set(0.42, 0.958, 0.03);
chiyoCandy.visible = false;
addMesh(chiyoCandy, new THREE.CylinderGeometry(0.07, 0.05, 0.022, 12), toon(0xb8c1bd), 0, 0.01, 0);
[
  [-0.025, 0.032, 0.005],
  [0.02, 0.03, 0.01],
  [0.0, 0.036, -0.025]
].forEach(([x, y, z], i) => {
  addMesh(chiyoCandy, new THREE.SphereGeometry(0.018, 7, 5), toon(i === 1 ? 0xd7b35e : 0xc88b58), x, y, z);
});

/* ---------------- little chalkboard for the finale ---------------- */

const boardBlankTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#233332';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 40; i++) {
    ctx.globalAlpha = 0.03 + Math.random() * 0.04;
    ctx.fillStyle = i % 2 ? '#d8e4d8' : '#071210';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 20 + Math.random() * 90, 1 + Math.random() * 4);
  }
  ctx.globalAlpha = 1;
  ctx.strokeStyle = 'rgba(216,229,216,.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(22, 22, 468, 468);
  ctx.fillStyle = 'rgba(228,236,220,.4)';
  ctx.font = '600 25px "Yu Gothic", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('HOSHI MART', 256, 78);
  ctx.strokeStyle = 'rgba(228,236,220,.12)';
  ctx.beginPath();
  ctx.moveTo(94, 390);
  ctx.lineTo(418, 390);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
})();
boardBlankTex.colorSpace = THREE.SRGBColorSpace;

const boardWrittenTex = (() => {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.drawImage(boardBlankTex.image, 0, 0);
  ctx.fillStyle = 'rgba(242,234,211,.9)';
  ctx.font = 'italic 46px "Yu Mincho", "Noto Serif JP", serif';
  ctx.textAlign = 'center';
  ctx.fillText('今夜も、', 256, 240);
  ctx.fillText('ありがとう。', 256, 308);
  ctx.fillStyle = '#e3bd72';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const r = i % 2 ? 8 : 20;
    ctx.lineTo(256 + Math.cos(a) * r, 396 + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
})();
boardWrittenTex.colorSpace = THREE.SRGBColorSpace;

const board = new THREE.Group();
board.position.set(1.72, 0.17, 1.52);
board.rotation.y = -0.16;
board.visible = false;
world.add(board);
{
  const wood = toon(0x795f45);
  const frame = addMesh(board, new THREE.BoxGeometry(0.6, 0.8, 0.06), wood, 0, 0.66, 0);
  addOutline(frame, 1.02);
  const boardFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, 0.68),
    new THREE.MeshBasicMaterial({ map: boardBlankTex })
  );
  boardFace.position.set(0, 0.66, 0.036);
  boardFace.renderOrder = 5;
  board.add(boardFace);
  board.userData.face = boardFace;
  // A-frame legs
  limb(board, new THREE.Vector3(-0.24, 0.0, -0.1), new THREE.Vector3(-0.24, 0.32, 0.06), 0.022, wood, 5);
  limb(board, new THREE.Vector3(0.24, 0.0, -0.1), new THREE.Vector3(0.24, 0.32, 0.06), 0.022, wood, 5);
  limb(board, new THREE.Vector3(-0.24, 0.0, 0.12), new THREE.Vector3(-0.24, 0.32, 0.06), 0.018, wood, 5);
  limb(board, new THREE.Vector3(0.24, 0.0, 0.12), new THREE.Vector3(0.24, 0.32, 0.06), 0.018, wood, 5);
}

/* ---------------- hotspots ---------------- */

function makeHitbox(id, x, y, z, sx, sy, sz, label, priority = 1) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false
    })
  );
  mesh.position.set(x, y, z);
  mesh.userData.hotspot = id;
  mesh.userData.label = label;
  mesh.userData.priority = priority;
  world.add(mesh);
  return mesh;
}

function makeOutlineBox(x, y, z, sx, sy, sz, color) {
  const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(sx, sy, sz));
  const material = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    depthTest: false
  });
  const outline = new THREE.LineSegments(geo, material);
  outline.position.set(x, y, z);
  outline.visible = false;
  outline.renderOrder = 9;
  world.add(outline);
  return outline;
}

const hotspots = {
  vending: {
    id: 'vending',
    label: '自动贩卖机 · 热咖啡',
    hitbox: makeHitbox('vending', -2.65, 1.22, 1.27, 1.0, 2.15, 1.0, '自动贩卖机 · 热咖啡', 1),
    outline: makeOutlineBox(-2.65, 1.22, 1.27, 1.02, 2.06, 1.02, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  umbrella: {
    id: 'umbrella',
    label: '伞架 · 备用伞',
    hitbox: makeHitbox('umbrella', 0.08, 0.98, 1.11, 0.64, 1.3, 0.64, '伞架 · 备用伞', 2),
    outline: makeOutlineBox(0.08, 0.98, 1.11, 0.76, 1.3, 0.76, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  customer: {
    id: 'customer',
    label: '美咲',
    hitbox: makeHitbox('customer', 1.0, 1.12, 1.45, 0.7, 1.9, 0.7, '美咲', 1),
    outline: null,
    enabled: false,
    kind: 'person'
  },
  chiller: {
    id: 'chiller',
    label: '冷藏展示柜 · 布丁',
    hitbox: makeHitbox('chiller', 0.28, 0.8, 0.43, 0.95, 0.95, 0.82, '冷藏展示柜 · 布丁', 1),
    outline: makeOutlineBox(0.28, 0.8, 0.43, 0.86, 0.86, 0.72, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  candle: {
    id: 'candle',
    label: '收银台 · 蜡烛',
    hitbox: makeHitbox('candle', -0.16, 1.06, -0.5, 0.8, 0.75, 0.7, '收银台 · 蜡烛', 1),
    outline: makeOutlineBox(-0.16, 1.06, -0.5, 0.7, 0.65, 0.6, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  oden: {
    id: 'oden',
    label: '热食柜 · 关东煮',
    hitbox: makeHitbox('oden', -1.05, 1.18, 0.2, 0.9, 0.86, 0.8, '热食柜 · 关东煮', 1),
    outline: makeOutlineBox(-1.05, 1.18, 0.2, 0.82, 0.78, 0.7, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  tea: {
    id: 'tea',
    label: '收银台 · 热茶',
    hitbox: makeHitbox('tea', -0.45, 1.15, -0.2, 0.62, 0.6, 0.6, '收银台 · 热茶', 1),
    outline: makeOutlineBox(-0.45, 1.15, -0.2, 0.56, 0.55, 0.52, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  phone: {
    id: 'phone',
    label: '柜台电话',
    hitbox: makeHitbox('phone', -0.2, 1.13, -0.45, 0.6, 0.55, 0.55, '柜台电话', 1),
    outline: makeOutlineBox(-0.2, 1.13, -0.45, 0.54, 0.5, 0.5, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  catfood: {
    id: 'catfood',
    label: '货架 · 猫粮',
    hitbox: makeHitbox('catfood', -2.35, 0.9, 0.28, 0.72, 0.8, 0.62, '货架 · 猫粮', 1),
    outline: makeOutlineBox(-2.35, 0.9, 0.28, 0.65, 0.72, 0.56, 0xffc97a),
    enabled: false,
    kind: 'box'
  },
  board: {
    id: 'board',
    label: '小黑板 · 写一句话',
    hitbox: makeHitbox('board', 1.72, 0.72, 1.52, 0.76, 0.95, 0.56, '小黑板 · 写一句话', 1),
    outline: makeOutlineBox(1.72, 0.72, 1.52, 0.7, 0.88, 0.5, 0xffc97a),
    enabled: false,
    kind: 'box'
  }
};

function makeGroundRing(x, z, inner, outer, y = 0.178) {
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(inner, outer, 36),
    new THREE.MeshBasicMaterial({
      color: 0xffcf80,
      transparent: true,
      opacity: 0.58,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y, z);
  ring.visible = false;
  ring.renderOrder = 9;
  world.add(ring);
  return ring;
}

const customerRing = makeGroundRing(1.0, 1.45, 0.26, 0.34, 0.18);
const vendingRing = makeGroundRing(-2.65, 1.27, 0.34, 0.43, 0.179);
const umbrellaRing = makeGroundRing(0.08, 1.11, 0.22, 0.29, 0.179);

/* ---------------- floating hotspot stars ---------------- */

const starTex = (() => {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  const halo = ctx.createRadialGradient(128, 128, 2, 128, 128, 120);
  halo.addColorStop(0, 'rgba(255,232,178,.85)');
  halo.addColorStop(0.18, 'rgba(255,208,132,.42)');
  halo.addColorStop(0.58, 'rgba(255,190,105,.08)');
  halo.addColorStop(1, 'rgba(255,190,105,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, 256, 256);
  ctx.translate(128, 128);
  ctx.fillStyle = '#fff1c7';
  ctx.shadowColor = '#ffcf79';
  ctx.shadowBlur = 26;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? 62 : 11;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return new THREE.CanvasTexture(c);
})();
starTex.colorSpace = THREE.SRGBColorSpace;

function makeHotspotStar(x, y, z) {
  const material = new THREE.SpriteMaterial({
    map: starTex,
    color: 0xffd58c,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    depthTest: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });
  const sprite = new THREE.Sprite(material);
  sprite.position.set(x, y, z);
  sprite.scale.set(0.54, 0.54, 1);
  sprite.visible = false;
  sprite.renderOrder = 11;
  world.add(sprite);
  sprite.userData.baseY = y;
  return sprite;
}

const vendingStar = makeHotspotStar(-2.65, 2.38, 1.92);
const umbrellaStar = makeHotspotStar(0.08, 1.7, 1.45);
const chillerStar = makeHotspotStar(0.28, 1.5, 0.92);
const candleStar = makeHotspotStar(-0.16, 1.85, -0.16);
const odenStar = makeHotspotStar(-1.05, 1.95, 0.56);
const teaStar = makeHotspotStar(-0.45, 1.78, 0.08);
const phoneStar = makeHotspotStar(-0.2, 1.67, -0.2);
const catFoodStar = makeHotspotStar(-2.35, 1.72, 0.62);
const boardStar = makeHotspotStar(1.72, 1.78, 1.65);

function enableHotspot(id, on = true) {
  const h = hotspots[id];
  if (!h) return;
  h.enabled = on;
  if (h.outline) h.outline.visible = on;
  if (id === 'customer') customerRing.visible = on;
  if (id === 'vending') {
    vendingRing.visible = on;
    vendingStar.visible = on;
  }
  if (id === 'umbrella') {
    umbrellaRing.visible = on;
    umbrellaStar.visible = on;
  }
  if (id === 'chiller') chillerStar.visible = on;
  if (id === 'candle') candleStar.visible = on;
  if (id === 'oden') odenStar.visible = on;
  if (id === 'tea') teaStar.visible = on;
  if (id === 'phone') phoneStar.visible = on;
  if (id === 'catfood') catFoodStar.visible = on;
  if (id === 'board') boardStar.visible = on;
  if (!on && state.hoverId === id) hideHover();
}

function disableHotspot(id) {
  enableHotspot(id, false);
}

function activeHitboxes() {
  return Object.values(hotspots).filter((h) => h.enabled).map((h) => h.hitbox);
}

/* ---------------- hover / pick ---------------- */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

function pickAt(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(activeHitboxes(), false);
  if (!hits.length) return null;
  let best = hits[0];
  for (let i = 1; i < hits.length; i++) {
    if ((hits[i].object.userData.priority || 0) > (best.object.userData.priority || 0)) {
      best = hits[i];
    }
  }
  return best.object.userData;
}

function showHover(hit, event) {
  if (!hit) {
    hideHover();
    return;
  }
  state.hoverId = hit.hotspot;
  ui.hover.textContent = hit.label;
  ui.hover.classList.remove('hidden');
  const pad = 16;
  const x = Math.min(window.innerWidth - 220, event.clientX + pad);
  const y = Math.max(12, event.clientY - 34);
  ui.hover.style.left = `${Math.max(10, x)}px`;
  ui.hover.style.top = `${y}px`;
  canvas.classList.add('hovering');
}

function hideHover() {
  state.hoverId = null;
  ui.hover.classList.add('hidden');
  canvas.classList.remove('hovering');
}

let overCanvas = false;
canvas.addEventListener('pointerenter', () => { overCanvas = true; });
canvas.addEventListener('pointerleave', () => {
  overCanvas = false;
  hideHover();
});

canvas.addEventListener('pointermove', (event) => {
  if (state.locked || !state.started || state.phase === 'title' || state.phase === 'done') return;
  if (event.pointerType === 'touch') return;
  if (event.buttons !== 0) {
    hideHover();
    return;
  }
  const hit = pickAt(event.clientX, event.clientY);
  if (hit) showHover(hit, event);
  else hideHover();
});

let pointerDown = null;
canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  pointerDown = { x: event.clientX, y: event.clientY, t: performance.now() };
  hideHover();
});

canvas.addEventListener('pointerup', (event) => {
  if (!pointerDown || event.button !== 0) return;
  const dist = Math.hypot(event.clientX - pointerDown.x, event.clientY - pointerDown.y);
  const elapsed = performance.now() - pointerDown.t;
  pointerDown = null;
  if (dist > 8 || elapsed > 700) return;
  if (state.locked || !state.started || state.phase === 'title' || state.phase === 'done') return;
  const hit = pickAt(event.clientX, event.clientY);
  if (hit) handleHotspot(hit.hotspot);
});

canvas.addEventListener('pointercancel', () => { pointerDown = null; });

/* ---------------- hint toast ---------------- */

let hintTimer = null;
function showHint(text, ms = 5000) {
  clearTimeout(hintTimer);
  ui.hint.textContent = text;
  ui.hint.classList.add('show');
  if (ms > 0) {
    hintTimer = setTimeout(() => {
      ui.hint.classList.remove('show');
    }, ms);
  }
}

function hideHint() {
  clearTimeout(hintTimer);
  ui.hint.classList.remove('show');
}

/* ---------------- dialogue ---------------- */

let dialog = null;
let typeTimer = null;

function lockInput() {
  state.locked = true;
  canvas.style.pointerEvents = 'none';
  hideHover();
}

function unlockInput() {
  state.locked = false;
  canvas.style.pointerEvents = 'auto';
}

function typeLine(fullText, speaker) {
  clearInterval(typeTimer);
  dialog.typing = true;
  dialog.fullText = fullText;
  ui.text.textContent = '';
  updateFooter();
  if (speaker) gameAudio.voice(speaker);
  let i = 0;
  typeTimer = setInterval(() => {
    if (!dialog) {
      clearInterval(typeTimer);
      return;
    }
    i += 1;
    ui.text.textContent = fullText.slice(0, i);
    if (speaker && i % 3 === 0) gameAudio.voice(speaker);
    if (i >= fullText.length) {
      clearInterval(typeTimer);
      dialog.typing = false;
      updateFooter();
    }
  }, 20);
}

function finishTyping() {
  if (!dialog || !dialog.typing) return;
  clearInterval(typeTimer);
  dialog.typing = false;
  ui.text.textContent = dialog.fullText || '';
  updateFooter();
}

function updateFooter() {
  if (!dialog) return;
  if (dialog.mode === 'choices') {
    ui.footer.classList.add('choice-mode');
    ui.continueLabel.textContent = '选择你的回答';
  } else {
    ui.footer.classList.remove('choice-mode');
    ui.continueLabel.textContent = dialog.typing ? '点击显示全部' : '点击继续';
  }
}

function setSpeaker(speaker) {
  ui.speaker.textContent = speaker || '';
  ui.speaker.style.visibility = speaker ? 'visible' : 'hidden';
  const accents = {
    '美咲': '#c7a36b',
    '小春': '#d7a36d',
    '佐藤': '#8fb0bf',
    '千代': '#c99a94'
  };
  const alt = { '美咲': '美咲的立绘', '小春': '小春的立绘', '佐藤': '佐藤的立绘', '千代': '千代的立绘' };
  if (speaker && alt[speaker]) {
    ui.portrait.alt = alt[speaker];
    ui.panel.style.setProperty('--speaker-accent', accents[speaker]);
  }
}

function openDialogueShell() {
  ui.dialogue.classList.remove('hidden');
  ui.choices.classList.add('hidden');
  ui.choices.innerHTML = '';
  lockInput();
  hideHint();
  gameAudio.duck(true);
  ui.panel.style.cursor = 'default';
}

function closeDialogue(triggerDone = true) {
  if (!dialog) return;
  const done = dialog.onDone;
  clearInterval(typeTimer);
  ui.dialogue.classList.add('hidden');
  ui.choices.innerHTML = '';
  ui.choices.classList.add('hidden');
  dialog = null;
  gameAudio.duck(false);
  unlockInput();
  if (triggerDone && done) after(30, done);
}

function renderLine() {
  if (!dialog) return;
  const line = dialog.lines[dialog.index];
  setSpeaker(line.speaker || '');
  ui.text.classList.toggle('narration', !!line.narration);
  ui.choices.classList.add('hidden');
  ui.choices.innerHTML = '';
  ui.footer.classList.remove('choice-mode');
  ui.panel.style.cursor = 'pointer';
  typeLine(line.text, line.speaker);
}

function playLines(lines, onDone) {
  if (dialog) closeDialogue(false);
  dialog = {
    mode: 'lines',
    lines,
    index: 0,
    onDone,
    typing: false,
    fullText: ''
  };
  openDialogueShell();
  renderLine();
}

function advanceDialogue() {
  if (!dialog) return;
  if (dialog.mode === 'choices') return;
  if (dialog.typing) {
    finishTyping();
    return;
  }
  if (dialog.index < dialog.lines.length - 1) {
    dialog.index += 1;
    renderLine();
  } else {
    closeDialogue(true);
  }
}

function showChoices({ speaker, text, options, onSelect }) {
  if (dialog) closeDialogue(false);
  dialog = {
    mode: 'choices',
    options,
    onSelect,
    typing: false,
    fullText: text
  };
  openDialogueShell();
  setSpeaker(speaker);
  ui.text.classList.remove('narration');
  ui.text.textContent = text;
  ui.choices.innerHTML = '';
  ui.choices.classList.remove('hidden');
  ui.footer.classList.add('choice-mode');
  ui.continueLabel.textContent = '选择你的回答';
  ui.panel.style.cursor = 'default';
  if (speaker) gameAudio.voice(speaker);
  options.forEach((opt, index) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'choice';
    b.innerHTML = `<span class="num">${index + 1}</span>${opt.text}`;
    b.addEventListener('mouseenter', () => gameAudio.hover());
    b.addEventListener('focus', () => gameAudio.hover());
    b.addEventListener('click', (event) => {
      event.stopPropagation();
      selectChoice(index);
    });
    ui.choices.appendChild(b);
  });
}

function selectChoice(index) {
  if (!dialog || dialog.mode !== 'choices') return;
  const option = dialog.options[index];
  const onSelect = dialog.onSelect;
  if (!option) return;
  gameAudio.select();
  closeDialogue(false);
  onSelect?.(option, index);
}

ui.dialogue.addEventListener('click', (event) => {
  if (!dialog) return;
  if (event.target.closest('.choice')) return;
  if (dialog.mode === 'choices') return;
  advanceDialogue();
});

window.addEventListener('keydown', (event) => {
  if (!dialog) return;
  if (dialog.mode === 'choices') {
    const n = Number(event.key);
    if (Number.isInteger(n) && n >= 1 && n <= dialog.options.length) {
      event.preventDefault();
      selectChoice(n - 1);
    }
    return;
  }
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    advanceDialogue();
  }
});

/* ---------------- customer motion / traces ---------------- */

function startMotion(motion) {
  state.motion = { t: 0, ...motion };
}

function moveCustomer(from, to, dur, fromRot, toRot, onDone) {
  miwako.root.visible = true;
  miwako.root.position.copy(from);
  miwako.root.rotation.y = fromRot;
  startMotion({
    dur,
    from: from.clone(),
    to: to.clone(),
    fromRot,
    toRot,
    bob: true,
    onDone
  });
}

function showCoffee() {
  state.coffee = true;
  miwako.coffee.visible = true;
  state.canT = 0;
  miwako.coffee.scale.setScalar(0.001);
}

function applyUmbrellaLend() {
  if (state.umbrella) return;
  state.umbrella = true;
  disableHotspot('umbrella');
  miwako.broken.visible = false;
  miwako.spare.visible = true;
  state.umbrellaT = 0;
  miwako.spare.scale.setScalar(0.8);
  // leave one empty slot in the stand
  const stand = interactive.umbrellaStand;
  if (stand && stand.children.length >= 5) {
    // pole, ring, then three umbrellas of [shaft, canopy, handle]
    stand.children[2].visible = false;
    stand.children[3].visible = false;
    stand.children[4].visible = false;
  }
}

function showTrace() {
  state.note = true;
  note.visible = true;
  note.scale.setScalar(0.001);
  state.noteT = 0;
  canTrace.visible = true;
  canTrace.scale.setScalar(1);
}

function removeCustomer() {
  miwako.root.visible = false;
}

/* ---------------- game flow ---------------- */

function beginGame() {
  if (state.started) return;
  state.started = true;
  state.act = 1;
  state.phase = 'entering';
  ui.title.classList.add('leaving');
  after(620, () => ui.title.classList.add('hidden'));
  ui.portrait.src = miwakoPortrait;
  updateSoundButton();
  applyMood(1);
  gameAudio.init().then(() => {
    gameAudio.startAmbient();
    gameAudio.chime();
    gameAudio.footsteps(3, 0.34);
  });
  miwako.body.visible = true;
  koharu.body.visible = false;
  state.activeBody = miwako.body;
  hotspots.customer.label = '美咲';
  hotspots.customer.hitbox.userData.label = '美咲';

  setCamera(entryView(), true);
  after(900, () => setCamera(homeView()));
  H.setIdleDrift(false);
  miwako.root.visible = true;
  miwako.root.position.copy(ENTRY_FROM);
  miwako.root.rotation.y = -2.0;
  ui.hint.classList.remove('show');

  moveCustomer(ENTRY_FROM, ENTRY_TO, 1.75, -2.0, 0.08, () => {
    state.phase = 'intro';
    playLines([
      { speaker: '美咲', text: '晚上好……啊，店还开着吧？' },
      { speaker: '美咲', text: '太好了。雨突然大起来，末班车也没了。' },
      { narration: true, text: '她把坏掉的伞靠在门边，轻轻搓了搓手。' },
      { speaker: '美咲', text: '不好意思……能给我一罐热咖啡吗？' }
    ], () => {
      state.phase = 'need_coffee';
      enableHotspot('vending');
      showHint('自动贩卖机 · 热咖啡', 5200);
    });
  });
}

function handleHotspot(id) {
  if (state.locked) return;
  if (id === 'vending' && state.phase === 'need_coffee') {
    serveCoffee();
    return;
  }
  if (id === 'umbrella' && state.phase === 'post_coffee' && !state.umbrella) {
    lendUmbrellaByHotspot();
    return;
  }
  if (id === 'customer' && state.phase === 'post_coffee') {
    openFinalChoices();
    return;
  }
  if (id === 'chiller' && state.phase === 'need_pudding') {
    servePudding();
    return;
  }
  if (id === 'chiller' && state.phase === 'need_milk') {
    serveMilk();
    return;
  }
  if (id === 'candle' && state.phase === 'need_candle') {
    serveCandle();
    return;
  }
  if (id === 'oden' && state.phase === 'need_oden') {
    serveOden();
    return;
  }
  if (id === 'tea' && state.phase === 'need_tea') {
    serveTea();
    return;
  }
  if (id === 'phone' && state.phase === 'need_phone') {
    servePhone();
    return;
  }
  if (id === 'catfood' && state.phase === 'need_catfood') {
    serveCatFood();
    return;
  }
  if (id === 'board' && state.phase === 'finale_board') {
    writeBoard();
  }
}

function serveCoffee() {
  state.phase = 'coffee_focus';
  disableHotspot('vending');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('fridge');
  setCamera(VIEW_VENDING);
  after(1000, () => {
    gameAudio.sfx('can');
    showCoffee();
    setCamera(homeView());
    after(650, () => {
      playLines([
        { speaker: '美咲', text: '谢谢……手都冻僵了。' },
        { speaker: '美咲', text: '啊，伞骨也断了一根。不过，等雨小一点就好了。' }
      ], () => {
        state.phase = 'post_coffee';
        enableHotspot('umbrella');
        enableHotspot('customer');
        showHint('可以借她一把伞，或和美咲说话', 5600);
      });
    });
  });
}

function lendUmbrellaByHotspot() {
  applyUmbrellaLend();
  state.phase = 'lending_umbrella';
  disableHotspot('customer');
  hideHint();
  lockInput();
  gameAudio.sfx('umbrella');
  setCamera(VIEW_UMBRELLA);
  after(900, () => {
    setCamera(homeView());
    after(500, () => {
      playLines([
        { speaker: '美咲', text: '哎，可以吗？……谢谢。明天一定还回来。' }
      ], () => {
        state.phase = 'post_coffee';
        enableHotspot('customer');
        showHint('和美咲说话', 4800);
      });
    });
  });
}

function openFinalChoices() {
  if (state.phase !== 'post_coffee') return;
  disableHotspot('umbrella');
  disableHotspot('customer');
  hideHint();
  hideHover();

  const options = [
    { text: '雨停之前，在这里休息一下吧。' },
    { text: '今晚辛苦了，路上小心。' }
  ];
  options.push(
    state.umbrella
      ? { text: '咖啡还烫，小心一点。' }
      : { text: '店里有伞，拿一把走吧。' }
  );

  showChoices({
    speaker: '美咲',
    text: '……那个，我差不多该走了。',
    options,
    onSelect: (option, index) => handleFinalChoice(option, index)
  });
}

function handleFinalChoice(option, index) {
  if (index === 2 && !state.umbrella) {
    applyUmbrellaLend();
    playLines([
      { speaker: '美咲', text: '真的可以吗？……那我借一把。明天一定还。' }
    ], () => finishConversation('umbrella'));
    return;
  }

  const response = index === 0
    ? [
        { speaker: '美咲', text: '……那我稍微坐一会儿。这里，很暖和。' },
        { narration: true, text: '她捧着咖啡，在窗边安静地看了一会儿雨。' }
      ]
    : index === 1
      ? [
          { speaker: '美咲', text: '嗯。……谢谢你。已经，没那么累了。' }
        ]
      : [
          { speaker: '美咲', text: '嗯，我会的。……今晚的咖啡，特别好喝。' }
        ];

  playLines(response, () => finishConversation(index === 0 ? 'rest' : 'thanks'));
}

function finishConversation(flavor) {
  const beat = flavor === 'rest'
    ? { narration: true, text: '雨小了一点。她把空罐放在柜台一角，站起身。' }
    : { narration: true, text: '她把空罐放在柜台一角，从口袋里摸出一个小本子。' };

  playLines([
    beat,
    { speaker: '美咲', text: '那我走啦。……今晚，谢谢。' }
  ], () => endActOne());
}

function endActOne() {
  state.phase = 'leaving1';
  hideHint();
  hideHover();
  disableHotspot('umbrella');
  disableHotspot('customer');
  disableHotspot('vending');
  lockInput();
  gameAudio.footsteps(3, 0.31);
  showTrace();

  miwako.root.visible = true;
  moveCustomer(
    miwako.root.position.clone(),
    ENTRY_FROM,
    1.35,
    miwako.root.rotation.y,
    -2.0,
    () => {
      removeCustomer();
      after(600, () => fadeToNextAct());
    }
  );
}

/* ---------------- second act ---------------- */

function fadeToNextAct() {
  gameAudio.sfx('chapter');
  ui.fade.classList.add('show');
  after(650, () => {
    startActTwo();
    after(460, () => ui.fade.classList.remove('show'));
  });
}

function startActTwo() {
  state.act = 2;
  state.phase = 'entering2';
  state.pudding = false;
  state.candle = false;
  state.bagMessage = false;

  ui.portrait.src = koharuPortrait;
  miwako.body.visible = false;
  koharu.body.visible = true;
  state.activeBody = koharu.body;
  hotspots.customer.label = '小春';
  hotspots.customer.hitbox.userData.label = '小春';

  applyMood(2);
  gameAudio.chime();
  gameAudio.footsteps(3, 0.34);
  miwako.root.visible = true;
  miwako.root.position.copy(ENTRY_FROM);
  miwako.root.rotation.y = -2.0;
  setCamera(entryView(), true);
  after(900, () => setCamera(homeView()));

  moveCustomer(ENTRY_FROM, ENTRY_TO, 1.75, -2.0, 0.08, () => {
    state.phase = 'intro2';
    playLines([
      { narration: true, text: '01:05。雨小了一点，门铃又响了一次。' },
      { speaker: '小春', text: '晚上好……那个，还开着吗？' },
      { speaker: '小春', text: '我想问一下……有蛋糕吗？今天是我弟弟的生日。' },
      { speaker: '小春', text: '蛋糕店已经关门了。我也知道，便利店不会有蛋糕……' },
      { narration: true, text: '她把湿掉的黄色雨伞收在门口，怀里抱着一个小小的环保袋。' },
      { speaker: '小春', text: '布丁之类的……也可以吗？' }
    ], () => {
      state.phase = 'need_pudding';
      enableHotspot('chiller');
      showHint('冷藏展示柜 · 布丁', 5400);
    });
  });
}

function servePudding() {
  state.phase = 'pudding_focus';
  disableHotspot('chiller');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('fridge');
  setCamera(VIEW_CHILLER);
  after(1000, () => {
    state.pudding = true;
    gameAudio.sfx('paper');
    koharu.pudding.visible = true;
    koharu.pudding.scale.setScalar(0.001);
    state.puddingT = 0;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { speaker: '小春', text: '布丁……这个，可以吗？' },
        { speaker: '小春', text: '弟弟说过想吃布丁。只是我总觉得，生日一定要有蛋糕。' }
      ], () => {
        state.phase = 'need_candle';
        enableHotspot('candle');
        showHint('收银台 · 蜡烛', 5200);
      });
    });
  });
}

function serveCandle() {
  state.phase = 'candle_focus';
  disableHotspot('candle');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('drawer');
  setCamera(VIEW_CANDLE);
  after(1000, () => {
    state.candle = true;
    gameAudio.sfx('coin');
    koharu.candle.visible = true;
    koharu.candle.scale.setScalar(0.001);
    state.candleT = 0;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { speaker: '小春', text: '哇……还有蜡烛。' },
        { speaker: '小春', text: '可是，没有蛋糕，会不会很奇怪？' }
      ], () => {
        state.phase = 'final2';
        openFinalChoicesKoharu();
      });
    });
  });
}

function openFinalChoicesKoharu() {
  if (state.phase !== 'final2') return;
  disableHotspot('chiller');
  disableHotspot('candle');
  hideHint();
  hideHover();

  showChoices({
    speaker: '小春',
    text: '……那个，果然还是不像蛋糕吧。',
    options: [
      { text: '布丁也是生日蛋糕。' },
      { text: '点上蜡烛，就很像了。' },
      { text: '袋子上，我帮你写一句祝福。' }
    ],
    onSelect: (option, index) => handleKoharuChoice(index)
  });
}

function handleKoharuChoice(index) {
  if (index === 2) {
    state.bagMessage = true;
    gameAudio.sfx('paper');
    playLines([
      { narration: true, text: '你在纸袋上写下「お誕生日おめでとう」。' },
      { speaker: '小春', text: '诶……谢谢。总觉得，快要哭出来了。' }
    ], () => closingKoharu());
    return;
  }

  const response = index === 0
    ? [
        { speaker: '小春', text: '布丁也是……蛋糕。' },
        { narration: true, text: '她把布丁捧在手里，像是终于确认了什么。' }
      ]
    : [
        { speaker: '小春', text: '嗯。点上蜡烛的话，一定很像。' }
      ];

  playLines(response, () => closingKoharu());
}

function closingKoharu() {
  playLines([
    { narration: true, text: '她把布丁和蜡烛小心地放进袋子里。' },
    { speaker: '小春', text: '那我走啦。……今晚，真的谢谢。' }
  ], () => endActTwo());
}

function endActTwo() {
  state.phase = 'leaving2';
  hideHint();
  hideHover();
  disableHotspot('chiller');
  disableHotspot('candle');
  disableHotspot('customer');
  disableHotspot('umbrella');
  lockInput();
  gameAudio.footsteps(3, 0.31);

  miwako.root.visible = true;
  moveCustomer(
    miwako.root.position.clone(),
    ENTRY_FROM,
    1.3,
    miwako.root.rotation.y,
    -2.0,
    () => {
      removeCustomer();
      after(500, () => {
        sticker.visible = true;
        if (state.bagMessage) bagTrace.visible = true;
        fadeToActThree();
      });
    }
  );
}

/* ---------------- third act ---------------- */

function fadeToActThree() {
  gameAudio.sfx('chapter');
  ui.fade.classList.add('show');
  after(650, () => {
    startActThree();
    after(460, () => ui.fade.classList.remove('show'));
  });
}

function startActThree() {
  state.act = 3;
  state.phase = 'entering3';
  state.oden = false;
  state.tea = false;
  state.phone = false;
  state.snack = false;

  ui.portrait.src = satoPortrait;
  miwako.body.visible = false;
  koharu.body.visible = false;
  sato.body.visible = true;
  state.activeBody = sato.body;
  hotspots.customer.label = '佐藤';
  hotspots.customer.hitbox.userData.label = '佐藤';

  applyMood(3);
  gameAudio.chime();
  gameAudio.footsteps(3, 0.34);
  miwako.root.visible = true;
  miwako.root.position.copy(ENTRY_FROM);
  miwako.root.rotation.y = -2.0;
  setCamera(entryView(), true);
  after(900, () => setCamera(homeView()));

  moveCustomer(ENTRY_FROM, ENTRY_TO, 1.75, -2.0, 0.08, () => {
    state.phase = 'intro3';
    playLines([
      { narration: true, text: '02:20。雨又大了一点。门外那辆 HOSHI MART 的货车亮着双闪。' },
      { speaker: '佐藤', text: '晚上好。……这雨，真不打算停啊。' },
      { speaker: '佐藤', text: '能让我在这儿躲一会儿吗？一份关东煮，一杯热茶。' },
      { speaker: '佐藤', text: '还有……电话能借我一下吗？手机没电了。' },
      { narration: true, text: '他把湿透的配送帽夹在胳膊下，肩膀上的雨水滴在地垫上。' }
    ], () => {
      state.phase = 'need_oden';
      enableHotspot('oden');
      showHint('热食柜 · 关东煮', 5400);
    });
  });
}

function serveOden() {
  state.phase = 'oden_focus';
  disableHotspot('oden');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('drawer');
  setCamera(VIEW_ODEN);
  after(1000, () => {
    state.oden = true;
    sato.oden.visible = true;
    sato.oden.scale.setScalar(0.001);
    state.odenT = 0;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { narration: true, text: '你从热食柜里盛了一小碗关东煮。' },
        { speaker: '佐藤', text: '谢谢。……还是热的。' }
      ], () => {
        state.phase = 'need_tea';
        enableHotspot('tea');
        showHint('收银台 · 热茶', 5200);
      });
    });
  });
}

function serveTea() {
  state.phase = 'tea_focus';
  disableHotspot('tea');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('pour');
  setCamera(VIEW_TEA);
  after(1000, () => {
    state.tea = true;
    sato.tea.visible = true;
    sato.tea.scale.setScalar(0.001);
    state.teaT = 0;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { narration: true, text: '热茶倒进纸杯，白雾慢慢升起来。' },
        { speaker: '佐藤', text: '这下，活过来了。' }
      ], () => {
        state.phase = 'need_phone';
        enableHotspot('phone');
        showHint('柜台电话', 5200);
      });
    });
  });
}

function servePhone() {
  state.phase = 'phone_focus';
  disableHotspot('phone');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('phone');
  setCamera(VIEW_PHONE);
  after(1000, () => {
    state.phone = true;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { narration: true, text: '他侧过身，把听筒贴在耳边。' },
        { speaker: '佐藤', text: '……嗯，是我。还在工作。雨很大，暂时回不去。' },
        { speaker: '佐藤', text: '演出……对不起啊。爸爸今天赶不上了。' },
        { speaker: '佐藤', text: '嗯。下次，一定听你讲。……好，我答应你。' },
        { narration: true, text: '他挂掉电话，安静了一小会儿。' },
        { speaker: '佐藤', text: '……谢谢。让您听了一通没什么用的电话。' }
      ], () => {
        state.phase = 'final3';
        openFinalChoicesSato();
      });
    });
  });
}

function openFinalChoicesSato() {
  if (state.phase !== 'final3') return;
  hideHint();
  hideHover();

  showChoices({
    speaker: '佐藤',
    text: '……我差不多该走了。',
    options: [
      { text: '今晚辛苦了。' },
      { text: '给女儿带点吃的吧。' },
      { text: '慢慢来，不着急。' }
    ],
    onSelect: (option, index) => handleSatoChoice(index)
  });
}

function handleSatoChoice(index) {
  if (index === 1) {
    state.snack = true;
    sato.snack.visible = true;
    sato.snack.scale.setScalar(0.001);
    state.snackT = 0;
    gameAudio.sfx('paper');
    playLines([
      { narration: true, text: '你从货架上拿了一个饭团，装进小纸袋。' },
      { speaker: '佐藤', text: '……这个，她喜欢。谢谢。' }
    ], () => closingSato());
    return;
  }

  const response = index === 0
    ? [{ speaker: '佐藤', text: '……嗯。谢谢。' }]
    : [{ speaker: '佐藤', text: '慢慢来啊。……是啊，今晚就慢慢来。' }];

  playLines(response, () => closingSato());
}

function closingSato() {
  playLines([
    { narration: true, text: '他吃完最后一口关东煮，把碗轻轻放回托盘。' },
    { speaker: '佐藤', text: '那我走了。……今晚，谢谢。' }
  ], () => endActThree());
}

function endActThree() {
  state.phase = 'leaving3';
  hideHint();
  hideHover();
  disableHotspot('oden');
  disableHotspot('tea');
  disableHotspot('phone');
  disableHotspot('customer');
  lockInput();
  gameAudio.footsteps(3, 0.31);

  miwako.root.visible = true;
  moveCustomer(
    miwako.root.position.clone(),
    ENTRY_FROM,
    1.3,
    miwako.root.rotation.y,
    -2.0,
    () => {
      removeCustomer();
      after(500, () => {
        crane.visible = true;
        if (state.snack) candy.visible = true;
        after(700, fadeToActFour);
      });
    }
  );
}

/* ---------------- fourth act ---------------- */

function fadeToActFour() {
  gameAudio.sfx('chapter');
  ui.fade.classList.add('show');
  after(650, () => {
    startActFour();
    after(460, () => ui.fade.classList.remove('show'));
  });
}

function startActFour() {
  state.act = 4;
  state.phase = 'entering4';
  state.chiyoMilk = false;
  state.chiyoCatFood = false;
  state.repairedUmbrella = false;

  ui.portrait.src = chiyoPortrait;
  miwako.body.visible = false;
  koharu.body.visible = false;
  sato.body.visible = false;
  chiyo.body.visible = true;
  state.activeBody = chiyo.body;
  hotspots.customer.label = '千代';
  hotspots.customer.hitbox.userData.label = '千代';
  hotspots.chiller.label = '冷柜 · 牛奶';
  hotspots.chiller.hitbox.userData.label = '冷柜 · 牛奶';

  applyMood(4);
  gameAudio.chime();
  gameAudio.footsteps(3, 0.34);
  miwako.root.visible = true;
  miwako.root.position.copy(ENTRY_FROM);
  miwako.root.rotation.y = -2.0;
  setCamera(entryView(), true);
  after(900, () => setCamera(homeView()));

  moveCustomer(ENTRY_FROM, ENTRY_TO, 1.75, -2.0, 0.08, () => {
    state.phase = 'intro4';
    playLines([
      { narration: true, text: '03:40。雨小了一点。' },
      { speaker: '千代', text: '晚上好。……牛奶和猫粮，有吗？' },
      { speaker: '千代', text: '门口的猫，等了一晚上了。' },
      { narration: true, text: '她把一把旧花伞靠在门边，伞骨上缠着胶带。' },
      { speaker: '千代', text: '伞被风吹坏了。不过，还能走。' }
    ], () => {
      state.phase = 'need_milk';
      enableHotspot('chiller');
      showHint('冷柜 · 牛奶', 5400);
    });
  });
}

function serveMilk() {
  state.phase = 'milk_focus';
  disableHotspot('chiller');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('fridge');
  setCamera(VIEW_CHILLER);
  after(1000, () => {
    state.chiyoMilk = true;
    chiyo.milk.visible = true;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { narration: true, text: '你从冷柜里拿了一盒牛奶。' },
        { speaker: '千代', text: '谢谢。要温的吗？……不用，这样就好。' }
      ], () => {
        state.phase = 'need_catfood';
        enableHotspot('catfood');
        showHint('货架 · 猫粮', 5200);
      });
    });
  });
}

function serveCatFood() {
  state.phase = 'catfood_focus';
  disableHotspot('catfood');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('paper');
  setCamera(VIEW_CATFOOD);
  after(1000, () => {
    state.chiyoCatFood = true;
    chiyo.catFood.visible = true;
    setCamera(homeView());
    after(650, () => {
      playLines([
        { narration: true, text: '你在货架最下层找到了猫粮。' },
        { speaker: '千代', text: '它只吃这个牌子。……比我挑食。' }
      ], () => {
        state.phase = 'final4';
        openFinalChoicesChiyo();
      });
    });
  });
}

function openFinalChoicesChiyo() {
  if (state.phase !== 'final4') return;
  hideHint();
  hideHover();

  showChoices({
    speaker: '千代',
    text: '……总是麻烦你们。我拿这些就够了。',
    options: [
      { text: '伞，我帮你修一下吧。' },
      { text: '猫也在等您呢。' },
      { text: '路上小心，慢慢走。' }
    ],
    onSelect: (option, index) => handleChiyoChoice(index)
  });
}

function handleChiyoChoice(index) {
  if (index === 0) {
    state.repairedUmbrella = true;
    gameAudio.sfx('umbrella');
    playLines([
      { narration: true, text: '你找出胶带，把伞骨重新缠好。' },
      { speaker: '千代', text: '手真巧。……这样，又能撑一阵子了。' }
    ], () => closingChiyo());
    return;
  }

  if (index === 1) {
    playLines([
      { speaker: '千代', text: '那孩子啊，只在下雨的时候来。……大概，是把我当成伞了吧。' }
    ], () => closingChiyo());
    return;
  }

  playLines([
    { speaker: '千代', text: '嗯。你也别太晚。' }
  ], () => closingChiyo());
}

function closingChiyo() {
  playLines([
    { narration: true, text: '她把牛奶和猫粮放进布袋，慢慢撑开那把旧伞。' },
    { speaker: '千代', text: '那我走了。……谢谢你，孩子。' }
  ], () => endActFour());
}

function endActFour() {
  state.phase = 'leaving4';
  hideHint();
  hideHover();
  disableHotspot('chiller');
  disableHotspot('catfood');
  disableHotspot('customer');
  lockInput();
  gameAudio.footsteps(3, 0.31);

  miwako.root.visible = true;
  moveCustomer(
    miwako.root.position.clone(),
    ENTRY_FROM,
    1.3,
    miwako.root.rotation.y,
    -2.0,
    () => {
      removeCustomer();
      after(500, () => {
        chiyoCandy.visible = true;
        after(900, fadeToFinale);
      });
    }
  );
}

function fadeToFinale() {
  lockInput();
  gameAudio.sfx('finale');
  ui.fade.classList.add('show');
  after(650, () => {
    if (typeof H.setDawn === 'function') H.setDawn();
    applyMood('dawn', true);
    ui.dawn.classList.add('show');
    board.visible = true;
    setCamera(homeView(), true);
    after(500, () => ui.fade.classList.remove('show'));
    after(700, () => {
      state.phase = 'finale_board';
      unlockInput();
      enableHotspot('board');
      showHint('小黑板 · 写下今晚的最后一句话', 6000);
    });
  });
}

function writeBoard() {
  if (state.phase !== 'finale_board') return;
  state.phase = 'finale_write';
  state.boardWritten = true;
  disableHotspot('board');
  hideHint();
  hideHover();
  lockInput();
  gameAudio.sfx('chalk');
  setCamera(VIEW_BOARD, true);
  after(900, () => {
    board.userData.face.material.map = boardWrittenTex;
    board.userData.face.material.needsUpdate = true;
    ui.panel.classList.add('no-portrait');
    playLines([
      { narration: true, text: '05:10。雨停了。' },
      { narration: true, text: '你在小黑板上，慢慢写下——' },
      { narration: true, text: '「今夜も、ありがとう。」' }
    ], () => {
      state.phase = 'finale_done';
      setCamera(END_VIEW);
      after(900, showFinalCard);
    });
  });
}

function showFinalCard() {
  state.phase = 'done';
  state.endShown = true;

  const traces = [
    '收银台上：美咲的便签',
    '公告栏：小春的手绘贴纸',
    '柜台角落：佐藤的纸鹤',
    '收银台：千代的糖果'
  ];
  if (state.umbrella) traces.push('伞架上：少了一把备用伞');
  if (state.bagMessage) traces.push('柜台上：写着祝福的纸袋');
  if (state.snack) traces.push('纸鹤旁：一颗糖');
  if (state.repairedUmbrella) traces.push('千代的花伞：修好了');
  traces.push('小黑板：今夜も、ありがとう');
  ui.endTraces.innerHTML = traces.join('<br>');
  ui.endQuote.textContent = '「今夜も、ありがとう。」';

  ui.endCard.classList.remove('hidden');
}

/* ---------------- end card ---------------- */

ui.start.addEventListener('click', beginGame);

ui.restart.addEventListener('click', () => {
  window.location.reload();
});

ui.free.addEventListener('click', () => {
  ui.endCard.classList.add('hidden');
  state.phase = 'free';
  unlockInput();
  hideHint();
  showHint('自由观看 · 拖动旋转，滚轮缩放', 4200);
});

/* ---------------- loop / visual polish ---------------- */

const miwakoPortrait = makePortrait();
const koharuPortrait = makeKoharuPortrait();
const satoPortrait = makeSatoPortrait();
const chiyoPortrait = makeChiyoPortrait();
ui.portrait.src = miwakoPortrait;

const gameClock = new THREE.Clock();

function animateGame() {
  requestAnimationFrame(animateGame);
  const dt = Math.min(gameClock.getDelta(), 0.08);
  const now = performance.now() / 1000;

  // entrance / exit motion
  if (state.motion) {
    const m = state.motion;
    m.t += dt;
    const k = Math.min(1, m.t / m.dur);
    const e = k * k * (3 - 2 * k);
    miwako.root.position.lerpVectors(m.from, m.to, e);
    if (m.bob) {
      miwako.root.position.y = m.from.y + Math.sin(k * Math.PI * 6) * 0.025 * (1 - e) + (m.to.y - m.from.y) * e;
    }
    miwako.root.rotation.y = THREE.MathUtils.lerp(m.fromRot, m.toRot, e);
    if (k >= 1) {
      miwako.root.position.copy(m.to);
      miwako.root.rotation.y = m.toRot;
      const done = m.onDone;
      state.motion = null;
      done?.();
    }
  }

  // gentle idle: torso breathing, no foot sliding
  if (miwako.root.visible && !state.motion && state.activeBody) {
    state.activeBody.position.y = Math.sin(now * 1.55) * 0.004;
    state.activeBody.rotation.z = Math.sin(now * 0.7) * 0.004;
  }

  // second-act finds settle into her hands
  if (koharu.pudding.visible && state.puddingT < 1) {
    state.puddingT = Math.min(1, state.puddingT + dt * 5.2);
    const e = 1 - Math.pow(1 - state.puddingT, 3);
    koharu.pudding.scale.setScalar(0.001 + e * 0.999);
  }
  if (koharu.candle.visible && state.candleT < 1) {
    state.candleT = Math.min(1, state.candleT + dt * 5.2);
    const e = 1 - Math.pow(1 - state.candleT, 3);
    koharu.candle.scale.setScalar(0.001 + e * 0.999);
  }
  if (sato.oden.visible && state.odenT < 1) {
    state.odenT = Math.min(1, state.odenT + dt * 5.2);
    const e = 1 - Math.pow(1 - state.odenT, 3);
    sato.oden.scale.setScalar(0.001 + e * 0.999);
  }
  if (sato.tea.visible && state.teaT < 1) {
    state.teaT = Math.min(1, state.teaT + dt * 5.2);
    const e = 1 - Math.pow(1 - state.teaT, 3);
    sato.tea.scale.setScalar(0.001 + e * 0.999);
  }
  if (sato.snack.visible && state.snackT < 1) {
    state.snackT = Math.min(1, state.snackT + dt * 5.2);
    const e = 1 - Math.pow(1 - state.snackT, 3);
    sato.snack.scale.setScalar(0.001 + e * 0.999);
  }

  if (sato.oden.visible) {
    steamGroup.visible = true;
    steamSprites.forEach((sprite) => {
      sprite.userData.life += dt * 0.5;
      if (sprite.userData.life > 1) sprite.userData.life -= 1;
      const life = sprite.userData.life;
      const fade = Math.sin(life * Math.PI);
      sprite.material.opacity = fade * 0.16;
      sprite.position.set(
        Math.sin(now * 0.7 + sprite.userData.swing) * 0.02 * life,
        life * 0.24,
        Math.cos(now * 0.5 + sprite.userData.swing) * 0.012 * life
      );
      sprite.scale.set(0.03 + life * 0.055, 0.07 + life * 0.1, 1);
    });
  } else {
    steamGroup.visible = false;
  }

  // coffee can pops into her hand
  if (miwako.coffee.visible && state.canT < 1) {
    state.canT = Math.min(1, state.canT + dt * 5.5);
    const e = 1 - Math.pow(1 - state.canT, 3);
    miwako.coffee.scale.setScalar(0.001 + e * 0.999);
  }

  // spare umbrella settles
  if (miwako.spare.visible && state.umbrellaT < 1) {
    state.umbrellaT = Math.min(1, state.umbrellaT + dt * 4.5);
    const e = 1 - Math.pow(1 - state.umbrellaT, 3);
    miwako.spare.scale.setScalar(0.8 + e * 0.2);
  }

  // note unfolds
  if (note.visible && state.noteT < 1) {
    state.noteT = Math.min(1, state.noteT + dt * 3.5);
    const e = 1 - Math.pow(1 - state.noteT, 3);
    note.scale.setScalar(0.001 + e * 0.999);
  }

  // pulse active hotspots
  for (const h of Object.values(hotspots)) {
    if (!h.enabled) continue;
    const pulse = 0.66 + Math.sin(now * 3.1) * 0.22;
    if (h.outline) h.outline.material.opacity = pulse;
  }
  if (hotspots.customer.enabled) customerRing.material.opacity = 0.38 + Math.sin(now * 2.4) * 0.15;
  if (hotspots.vending.enabled) {
    vendingRing.material.opacity = 0.42 + Math.sin(now * 2.8) * 0.16;
    vendingStar.position.y = vendingStar.userData.baseY + Math.sin(now * 1.9) * 0.08;
    vendingStar.material.rotation = now * 0.25;
  }
  if (hotspots.umbrella.enabled) {
    umbrellaRing.material.opacity = 0.42 + Math.sin(now * 2.8 + 1) * 0.16;
    umbrellaStar.position.y = umbrellaStar.userData.baseY + Math.sin(now * 2.1 + 1) * 0.06;
    umbrellaStar.material.rotation = now * 0.22;
  }
  if (hotspots.chiller.enabled) {
    chillerStar.position.y = chillerStar.userData.baseY + Math.sin(now * 2.0) * 0.06;
    chillerStar.material.rotation = now * 0.24;
  }
  if (hotspots.candle.enabled) {
    candleStar.position.y = candleStar.userData.baseY + Math.sin(now * 2.2 + 0.7) * 0.05;
    candleStar.material.rotation = now * 0.2;
  }
  if (hotspots.oden.enabled) {
    odenStar.position.y = odenStar.userData.baseY + Math.sin(now * 2.1 + 0.3) * 0.06;
    odenStar.material.rotation = now * 0.22;
  }
  if (hotspots.tea.enabled) {
    teaStar.position.y = teaStar.userData.baseY + Math.sin(now * 2.0 + 1.2) * 0.05;
    teaStar.material.rotation = now * 0.2;
  }
  if (hotspots.phone.enabled) {
    phoneStar.position.y = phoneStar.userData.baseY + Math.sin(now * 2.3 + 0.5) * 0.05;
    phoneStar.material.rotation = now * 0.18;
  }
  if (hotspots.catfood.enabled) {
    catFoodStar.position.y = catFoodStar.userData.baseY + Math.sin(now * 2.1 + 1.4) * 0.05;
    catFoodStar.material.rotation = now * 0.2;
  }
  if (hotspots.board.enabled) {
    boardStar.position.y = boardStar.userData.baseY + Math.sin(now * 1.9 + 0.9) * 0.055;
    boardStar.material.rotation = now * 0.16;
  }

  // keep the player's orbit in the storefront quadrant while playing
  if (state.started && state.phase !== 'title') {
    view.tTheta = THREE.MathUtils.clamp(view.tTheta, 0.12, 1.35);
    view.tPhi = THREE.MathUtils.clamp(view.tPhi, 1.02, 1.32);
  }

  // warm visitor light breathes very slightly
  const mood = state.mood || MOODS[1];
  visitorLight.intensity = mood.keyI + Math.sin(now * 1.3) * 0.22;
  visitorRim.intensity = mood.rimI + Math.sin(now * 1.05 + 0.8) * 0.12;
}

animateGame();

// debug hooks for the local prototype
window.__GAME = {
  state,
  beginGame,
  handleHotspot,
  openFinalChoices,
  enableHotspot,
  disableHotspot,
  applyUmbrellaLend,
  showTrace,
  startActTwo,
  servePudding,
  serveCandle,
  openFinalChoicesKoharu,
  startActThree,
  serveOden,
  serveTea,
  servePhone,
  openFinalChoicesSato,
  startActFour,
  serveMilk,
  serveCatFood,
  openFinalChoicesChiyo,
  writeBoard,
  audio: gameAudio,
  toggleSound,
  hits: () => activeHitboxes().map((h) => h.userData),
  view,
  miwako,
  koharu,
  sato,
  chiyo,
  note,
  sticker,
  crane,
  candy,
  board,
  ui
};
