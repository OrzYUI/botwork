import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createTextures } from './textures.js';
import { createMaterials } from './materials.js';
import { createStreet } from './street.js';
import { createBus } from './bus.js';
import { createShelter } from './shelter.js';
import { createTrees } from './trees.js';
import { createAtmosphere } from './atmosphere.js';
import { createPetalDrift } from './petals.js';
import { createTicketExperience } from './ticket.js';
import { mergeStaticOpaqueMeshes } from './optimize.js';
import { clamp, easeInOutCubic } from './util.js';

const canvas = document.getElementById('stage');
const body = document.body;
const scene = new THREE.Scene();

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.03;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);

const camera = new THREE.PerspectiveCamera(29, window.innerWidth / window.innerHeight, 0.2, 120);
const defaultTarget = new THREE.Vector3(0.16, 5.15, -0.55);
const viewDirection = new THREE.Vector3(2.15, 5.1, 35.5).normalize();

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.062;
controls.enablePan = false;
controls.rotateSpeed = 0.48;
controls.zoomSpeed = 0.6;
controls.minDistance = 13;
controls.maxDistance = 54;
controls.minPolarAngle = 0.82;
controls.maxPolarAngle = 1.535;
controls.minAzimuthAngle = -1.13;
controls.maxAzimuthAngle = 1.13;
controls.target.copy(defaultTarget);

/* ------------------------------------------------------------------ */
/* Scene assembly                                                      */
/* ------------------------------------------------------------------ */

const tex = createTextures(renderer);
const mats = createMaterials(renderer, tex);

const street = createStreet(renderer, tex, mats);
scene.add(street.group);

const shelter = createShelter(renderer, tex, mats);
scene.add(shelter.group);

const bus = createBus(renderer, tex, mats);
scene.add(bus.group);

const trees = createTrees(renderer, tex, mats, { roofBounds: shelter.roofBounds });
scene.add(trees.group);

// The scene is static apart from petals and light, so all opaque meshes
// sharing a material can be combined into a handful of draw calls.
const mergeStats = mergeStaticOpaqueMeshes(scene);

const petals = createPetalDrift(renderer, trees.treeResults, scene, {
  ambientCount: 52,
  burstCount: 245,
});

const atmosphere = createAtmosphere(scene, renderer, {
  street,
  bus,
  shelter,
  trees,
  tex,
  mats,
});

// Keep the heavy contact shadows but refresh them only when the light
// direction changes, not every frame.
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;

/* ------------------------------------------------------------------ */
/* Camera framing                                                      */
/* ------------------------------------------------------------------ */

let userHasInteracted = false;
let viewTween = null;
let savedView = null;
let reading = false;
let resumeTimer = 0;

const HORIZONTAL_FIT = 30.0;

function fitWidthFor(aspect) {
  // Narrow screens get a closer, gently cropped diorama rather than a
  // tiny wide strip lost in the middle of the page.
  if (aspect < 0.82) return 22.0;
  if (aspect < 1.12) return 26.0;
  return HORIZONTAL_FIT;
}

function cameraDistanceFor(fov, aspect, fit = HORIZONTAL_FIT) {
  return fit / (2 * Math.tan(THREE.MathUtils.degToRad(fov / 2)) * aspect);
}

function computeDefaultFrame() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const fit = fitWidthFor(aspect);
  let fov = 29.5;
  // widen just enough to keep the chosen stage width in view on squarer screens
  if (aspect < 1.58) {
    fov = clamp(THREE.MathUtils.radToDeg(2 * Math.atan(fit / (2 * 35.5 * aspect))), 29.5, 47);
  }
  let distance = cameraDistanceFor(fov, aspect, fit);
  if (aspect >= 1.58) distance = 35.7;
  return { fov, distance };
}

function setDefaultView() {
  const { fov, distance } = computeDefaultFrame();
  camera.fov = fov;
  camera.position.copy(defaultTarget).addScaledVector(viewDirection, distance);
  controls.target.copy(defaultTarget);
  camera.updateProjectionMatrix();
  camera.lookAt(controls.target);
  controls.update();
}

function fitOnResize() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  const overlayOpen = reading || viewTween !== null || document.body.classList.contains('ticket-open');
  if (!overlayOpen) {
    if (!userHasInteracted) {
      setDefaultView();
    } else {
      // keep the chosen angle, but ensure the far edges remain reachable
      const fit = fitWidthFor(aspect);
      const required = clamp(
        THREE.MathUtils.radToDeg(
          2 *
            Math.atan(
              fit /
                (2 * Math.max(1, controls.getDistance()) * Math.max(0.25, aspect)),
            ),
        ),
        29.5,
        55,
      );
      camera.fov = Math.max(camera.fov, required);
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }
  camera.aspect = aspect;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.needsUpdate = true;
}

setDefaultView();
fitOnResize();

controls.addEventListener('start', () => {
  userHasInteracted = true;
  if (reading) return;
});

/* ------------------------------------------------------------------ */
/* Ticket experience                                                   */
/* ------------------------------------------------------------------ */

const ticket = createTicketExperience({
  tex,
  onClose: () => {
    controls.enabled = !reading;
    body.classList.remove('ticket-open');
    scheduleResume(500);
  },
});

/* ------------------------------------------------------------------ */
/* UI                                                                  */
/* ------------------------------------------------------------------ */

const toastEl = document.getElementById('toast');
let toastTimer = 0;
function showToast(text, ms = 2600) {
  if (!toastEl) return;
  toastEl.textContent = text;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), ms);
}

const modeButtons = [...document.querySelectorAll('[data-mode-choice]')];
function setUiMode(mode) {
  modeButtons.forEach((b) => {
    const active = b.dataset.modeChoice === mode;
    b.classList.toggle('active', active);
    b.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}
modeButtons.forEach((button) => {
  button.addEventListener('click', () => {
    const mode = button.dataset.modeChoice;
    if (!mode) return;
    atmosphere.setMode(mode);
    setUiMode(mode);
  });
});
setUiMode('day');

const readerPanel = document.getElementById('reader-panel');
const readerNumber = document.getElementById('reader-number');
const readerCounter = document.getElementById('reader-counter');
const readerTitle = document.getElementById('reader-title');
const readerEn = document.getElementById('reader-en');
const readerDesc = document.getElementById('reader-desc');
const readerDots = [...document.querySelectorAll('#reader-dots i')];
const readerPrev = document.getElementById('reader-prev');
const readerNext = document.getElementById('reader-next');
const readerClose = document.getElementById('reader-close');
const readerReturn = document.getElementById('reader-return');

const pageDescriptions = [
  '四月的教场中路，蓝花楹把天空写成一场慢雨。风经过时，花落在长椅上，也落在没有寄出的信上。',
  '观光巴士从花影里经过。车窗摇下来的时候，花香会先上车；如果你不赶时间，可以坐到终点，再沿着花荫慢慢走回来。',
  '写给春天的一封信，不必寄出。把它折好，和今天的落日一起放在长椅上，等下一阵风来读。',
];

function updateReaderContent(index) {
  const page = ((index % 3) + 3) % 3;
  const meta = shelter.pageTitles[page];
  if (readerNumber) readerNumber.textContent = `0${page + 1}`;
  if (readerCounter) readerCounter.textContent = `0${page + 1} / 03`;
  if (readerTitle) readerTitle.textContent = meta.title;
  if (readerEn) readerEn.textContent = meta.en;
  if (readerDesc) readerDesc.textContent = pageDescriptions[page];
  readerDots.forEach((dot, i) => dot.classList.toggle('active', i === page));
}
shelter.setPageChangedCallback(updateReaderContent);
updateReaderContent(shelter.poster.state.index);

function clearResumeTimer() {
  if (resumeTimer) {
    clearTimeout(resumeTimer);
    resumeTimer = 0;
  }
}

function scheduleResume(delay = 900) {
  clearResumeTimer();
  if (reading || ticket.isOpen) return;
  resumeTimer = window.setTimeout(() => {
    if (!reading && !ticket.isOpen) shelter.poster.resume();
  }, delay);
}

function beginCameraTween(toPosition, toTarget, duration, onDone) {
  viewTween = {
    fromPos: camera.position.clone(),
    fromTarget: controls.target.clone(),
    toPos: toPosition.clone(),
    toTarget: toTarget.clone(),
    t: 0,
    duration,
    onDone,
  };
  controls.enabled = false;
}

function updateCameraTween(dt) {
  if (!viewTween) return;
  viewTween.t = Math.min(viewTween.duration, viewTween.t + dt);
  const k = easeInOutCubic(viewTween.t / viewTween.duration);
  camera.position.lerpVectors(viewTween.fromPos, viewTween.toPos, k);
  controls.target.lerpVectors(viewTween.fromTarget, viewTween.toTarget, k);
  camera.lookAt(controls.target);
  if (viewTween.t >= viewTween.duration) {
    const done = viewTween.onDone;
    viewTween = null;
    if (done) done();
  }
}

function enterReading() {
  if (reading || ticket.isOpen || viewTween) return;
  reading = true;
  clearResumeTimer();
  savedView = {
    position: camera.position.clone(),
    target: controls.target.clone(),
  };
  shelter.poster.pause();
  updateReaderContent(shelter.poster.state.index);
  body.classList.add('reading');
  readerPanel?.setAttribute('aria-hidden', 'false');
  canvas.style.cursor = 'default';
  const pose = shelter.poster.focusPose;
  beginCameraTween(pose.camera, pose.target, 1.35, () => {
    // keep controls asleep while reading, but re-sync their target
    controls.target.copy(pose.target);
  });
}

function leaveReading() {
  if (!reading) return;
  reading = false;
  body.classList.remove('reading');
  readerPanel?.setAttribute('aria-hidden', 'true');
  if (!savedView) {
    controls.enabled = true;
    return;
  }
  beginCameraTween(savedView.position, savedView.target, 1.2, () => {
    controls.enabled = true;
    controls.update();
    controls.saveState?.();
    scheduleResume(1300);
  });
}

readerPrev?.addEventListener('click', () => {
  shelter.poster.prev(true);
  updateReaderContent(shelter.poster.state.index);
});
readerNext?.addEventListener('click', () => {
  shelter.poster.next(true);
  updateReaderContent(shelter.poster.state.index);
});
[readerClose, readerReturn].forEach((btn) =>
  btn?.addEventListener('click', () => leaveReading()),
);

function burstFromCanopies() {
  const centers = trees.canopyCenters;
  if (!centers.length) return;
  const region = centers[Math.floor(Math.random() * centers.length)];
  const point = region.center.clone();
  point.y -= region.radius.y * 0.12;
  point.z += region.radius.z * 0.72;
  const started = petals.burstAt(point, 210);
  if (started) {
    const lines = [
      '风过，一场小小的花雨。',
      '蓝花楹轻轻摇了一下。',
      '花瓣落在还没有到站的午后。',
    ];
    showToast(lines[Math.floor(Math.random() * lines.length)], 2800);
  }
}

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const action = btn.dataset.action;
    if (action === 'petals') {
      burstFromCanopies();
      return;
    }
    if (action === 'poster') {
      if (!reading) enterReading();
      return;
    }
    if (action === 'ticket' && !ticket.isOpen) {
      if (reading) leaveReading();
      controls.enabled = false;
      clearResumeTimer();
      ticket.open();
    }
  });
});

/* ------------------------------------------------------------------ */
/* Pointer interactions                                                */
/* ------------------------------------------------------------------ */

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let pointerDownInfo = null;
let hoverRaf = 0;
let lastHoverEvent = null;

function canUseCanvas() {
  return !reading && !ticket.isOpen && !viewTween;
}

function pointerNDC(event) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
  return ndc;
}

function pickAt(event) {
  pointerNDC(event);
  raycaster.setFromCamera(ndc, camera);
  const posterHit = raycaster.intersectObject(shelter.poster.hit, false);
  if (posterHit.length) return { type: 'poster' };
  let best = null;
  const temp = new THREE.Vector3();
  for (const sphere of trees.hitSpheres) {
    const hit = raycaster.ray.intersectSphere(sphere, temp);
    if (hit) {
      const dist = raycaster.ray.origin.distanceTo(hit);
      if (!best || dist < best.dist) {
        best = { type: 'canopy', dist, point: hit.clone() };
      }
    }
  }
  return best;
}

function updateHover() {
  hoverRaf = 0;
  if (!lastHoverEvent || !canUseCanvas()) return;
  const hit = pickAt(lastHoverEvent);
  canvas.style.cursor = hit ? 'pointer' : 'grab';
}

canvas.addEventListener('pointerdown', (event) => {
  if (!canUseCanvas()) return;
  if (event.button !== undefined && event.button !== 0) return;
  pointerDownInfo = {
    x: event.clientX,
    y: event.clientY,
    time: performance.now(),
    moved: false,
  };
});

canvas.addEventListener('pointermove', (event) => {
  if (!canUseCanvas()) return;
  if (pointerDownInfo) {
    const dx = event.clientX - pointerDownInfo.x;
    const dy = event.clientY - pointerDownInfo.y;
    if (dx * dx + dy * dy > 36) pointerDownInfo.moved = true;
  }
  lastHoverEvent = event;
  if (!hoverRaf) hoverRaf = requestAnimationFrame(updateHover);
});

canvas.addEventListener('pointerleave', () => {
  if (!pointerDownInfo) canvas.style.cursor = 'grab';
  hoverRaf = 0;
  lastHoverEvent = null;
});

canvas.addEventListener('pointerup', (event) => {
  if (!pointerDownInfo) return;
  const info = pointerDownInfo;
  pointerDownInfo = null;
  if (!canUseCanvas()) return;
  if (info.moved || performance.now() - info.time > 700) return;
  const hit = pickAt(event);
  if (!hit) return;
  if (hit.type === 'poster') {
    enterReading();
  } else if (hit.type === 'canopy') {
    const started = petals.burstAt(hit.point, 210);
    if (started) {
      showToast(['风过，花影落了一层。', '一树花，轻轻地晃了晃。', '花瓣替风说了再见。'][Math.floor(Math.random() * 3)], 2600);
    }
  }
});

canvas.addEventListener('pointercancel', () => {
  pointerDownInfo = null;
});

window.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (ticket.isOpen) return;
    if (reading) leaveReading();
    return;
  }
  if (ticket.isOpen) return;
  if (reading) return;
  if (event.key === '1') {
    atmosphere.setMode('day');
    setUiMode('day');
  } else if (event.key === '2') {
    atmosphere.setMode('dusk');
    setUiMode('dusk');
  } else if (event.key === '3') {
    atmosphere.setMode('night');
    setUiMode('night');
  }
});

window.addEventListener('resize', () => {
  fitOnResize();
  ticket.resize();
});

/* ------------------------------------------------------------------ */
/* Animation loop                                                      */
/* ------------------------------------------------------------------ */

let last = performance.now();
let elapsed = 0;
let firstFrame = true;
let lastReadingIndex = -1;

function stepWorld(dt, render = true) {
  if (ticket.isOpen) {
    ticket.update(dt);
    return;
  }

  elapsed += dt;
  updateCameraTween(dt);
  if (viewTween === null && controls.enabled) controls.update();

  atmosphere.update(dt, elapsed);
  petals.update(dt, elapsed);
  shelter.update(dt, elapsed);

  if (reading && shelter.poster.state.index !== lastReadingIndex) {
    lastReadingIndex = shelter.poster.state.index;
    updateReaderContent(lastReadingIndex);
  }

  if (render) renderer.render(scene, camera);
}

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.0001, (now - last) / 1000));
  last = now;
  stepWorld(dt, true);

  if (firstFrame) {
    firstFrame = false;
    // let the first frame settle before the curtain lifts
    window.setTimeout(() => {
      body.classList.add('is-ready');
    }, 180);
  }
}

renderer.setAnimationLoop(tick);

// Small debug surface, useful for the live control panel and for tests.
window.__JACARANDA = {
  scene,
  camera,
  renderer,
  controls,
  tex,
  mats,
  street,
  bus,
  shelter,
  trees,
  petals,
  atmosphere,
  ticket,
  enterReading,
  leaveReading,
  burstFromCanopies,
  step(dt = 0.05, render = true) {
    stepWorld(dt, render);
  },
  get stats() {
    return {
      flowers: trees.flowerCount,
      leaves: trees.leafCount,
      branches: trees.treeResults.reduce((n, t) => n + t.branchGeometry.attributes.position.count, 0),
      drawCalls: renderer.info.render.calls,
      triangles: renderer.info.render.triangles,
      mode: atmosphere.state.mode,
      focus: reading,
      ticketOpen: ticket.isOpen,
      camera: camera.position.toArray().map((n) => +n.toFixed(2)),
      target: controls.target.toArray().map((n) => +n.toFixed(2)),
    };
  },
};

window.dispatchEvent(new CustomEvent('jacaranda-ready'));
