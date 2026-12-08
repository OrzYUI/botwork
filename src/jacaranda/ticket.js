import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createRNG,
  clamp,
  lerp,
  damp,
  easeInOutCubic,
  easeOutCubic,
  smoothstep,
  makeCanvas,
  canvasTexture,
  makeSoftTexture,
  drawTrumpet,
  drawLeaf,
} from './util.js';
import { getBotanicalGeometries } from './botanical.js';

const UP = new THREE.Vector3(0, 1, 0);

function makeFlapTexture(renderer) {
  const w = 1500;
  const h = 990;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(4207);
  ctx.fillStyle = '#eadfce';
  ctx.fillRect(0, 0, w, h);

  const g = ctx.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, 'rgba(255,251,240,0.3)');
  g.addColorStop(0.55, 'rgba(220,203,184,0.06)');
  g.addColorStop(1, 'rgba(160,135,135,0.16)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);

  // pressed border line
  ctx.strokeStyle = 'rgba(95,76,76,0.22)';
  ctx.lineWidth = 2;
  ctx.strokeRect(55, 55, w - 110, h - 110);
  ctx.strokeStyle = 'rgba(95,76,76,0.09)';
  ctx.lineWidth = 1;
  ctx.strokeRect(68, 68, w - 136, h - 136);

  // envelope triangular seam, kept faint so it stays quiet
  ctx.strokeStyle = 'rgba(108,88,80,0.15)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(3, h - 2);
  ctx.lineTo(w / 2, h * 0.55);
  ctx.lineTo(w - 3, h - 2);
  ctx.stroke();

  // stamp
  ctx.save();
  ctx.translate(w - 278, 118);
  ctx.fillStyle = '#d8c2cd';
  ctx.fillRect(0, 0, 176, 225);
  ctx.strokeStyle = 'rgba(90,69,84,0.3)';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, 176, 225);
  ctx.strokeStyle = 'rgba(90,69,84,0.13)';
  ctx.strokeRect(9, 9, 158, 207);
  drawTrumpet(ctx, 88, 126, 3.6, -0.35, 'rgba(95,72,116,0.6)');
  drawLeaf(ctx, 140, 180, 74, 14, -0.75, 'rgba(81,105,78,0.28)');
  ctx.fillStyle = 'rgba(87,68,82,0.52)';
  ctx.font = '400 18px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('蓝花楹 · 昆明', 88, 36);
  ctx.font = '400 14px Georgia, serif';
  ctx.fillText('KUNMING / APRIL 2026', 88, 56);
  ctx.restore();
  ctx.textAlign = 'left';

  // address lines, slightly handwritten
  ctx.strokeStyle = 'rgba(82,65,65,0.24)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(135, 515 + i * 80);
    ctx.lineTo(880 - i * 80, 515 + i * 80);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(154, 495);
  ctx.rotate(-0.035);
  ctx.fillStyle = 'rgba(75,60,62,0.7)';
  ctx.font = '400 41px "SimSun", "Songti SC", serif';
  ctx.fillText('给 爱花的人  收', 0, 0);
  ctx.font = 'italic 400 25px Georgia, serif';
  ctx.fillStyle = 'rgba(75,60,62,0.42)';
  ctx.fillText('care of the afternoon', 3, 56);
  ctx.restore();

  // postmark
  ctx.save();
  ctx.translate(1100, 385);
  ctx.rotate(-0.16);
  ctx.strokeStyle = 'rgba(84,63,81,0.22)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = 'rgba(84,63,81,0.35)';
  ctx.font = '400 17px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('教场中路', 0, -8);
  ctx.fillText('2026.04.26', 0, 17);
  ctx.restore();
  ctx.textAlign = 'left';

  // sender line
  ctx.fillStyle = 'rgba(80,64,64,0.35)';
  ctx.font = '400 20px Georgia, serif';
  ctx.fillText('FROM  JACARANDA POST OFFICE  ·  04 / 26', 136, h - 94);

  // a loose sprig in the lower left
  drawLeaf(ctx, 156, 866, 150, 27, -2.45, 'rgba(73,99,71,0.24)');
  drawLeaf(ctx, 190, 889, 126, 25, -1.8, 'rgba(73,99,71,0.18)');
  for (let i = 0; i < 8; i++) {
    drawTrumpet(
      ctx,
      248 + rng.range(-50, 80),
      812 + rng.range(-45, 30),
      rng.range(0.8, 1.5),
      rng.range(0, 6.28),
      'rgba(118,92,142,0.27)',
      0.8,
    );
  }

  for (let i = 0; i < 4000; i++) {
    const x = rng.range(0, w);
    const y = rng.range(0, h);
    ctx.fillStyle = `rgba(${rng.chance(0.5) ? '255,255,255' : '60,48,44'},${rng.range(0.01, 0.045)})`;
    ctx.fillRect(x, y, rng.range(0.5, 1.7), rng.range(0.4, 1.4));
  }

  return canvasTexture(c, renderer);
}

function makeLiningTexture(renderer) {
  const c = makeCanvas(768, 512);
  const ctx = c.getContext('2d');
  const rng = createRNG(9110);
  const g = ctx.createLinearGradient(0, 0, 768, 512);
  g.addColorStop(0, '#b9a8c2');
  g.addColorStop(0.55, '#a596b3');
  g.addColorStop(1, '#8e829e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 768, 512);

  // tiny printed blooms
  for (let i = 0; i < 38; i++) {
    const x = rng.range(0, 768);
    const y = rng.range(0, 512);
    drawTrumpet(ctx, x, y, rng.range(0.55, 1.2), rng.range(0, 6.28), 'rgba(233,218,235,0.13)', 0.7);
  }
  for (let i = 0; i < 5; i++) {
    const x = rng.range(0, 768);
    const y = rng.range(0, 512);
    drawLeaf(ctx, x, y, rng.range(35, 80), 10, rng.range(0, 6.28), 'rgba(225,220,211,0.06)');
  }
  ctx.strokeStyle = 'rgba(238,229,239,0.16)';
  ctx.lineWidth = 1;
  ctx.strokeRect(18, 18, 732, 476);
  for (let i = 0; i < 2600; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rng.range(0.01, 0.04)})`;
    ctx.fillRect(rng.range(0, 768), rng.range(0, 512), rng.range(0.5, 1.5), 1);
  }
  return canvasTexture(c, renderer);
}

function makeLinenTexture(renderer) {
  const c = makeCanvas(1024, 1024);
  const ctx = c.getContext('2d');
  const rng = createRNG(7229);
  ctx.fillStyle = '#7d6c68';
  ctx.fillRect(0, 0, 1024, 1024);

  // woven grain
  for (let i = 0; i < 1024; i += 3) {
    ctx.strokeStyle = `rgba(255,236,219,${rng.range(0.008, 0.035)})`;
    ctx.lineWidth = rng.range(0.4, 1);
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 1024);
    ctx.stroke();
    ctx.strokeStyle = `rgba(34,24,25,${rng.range(0.008, 0.03)})`;
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(1024, i);
    ctx.stroke();
  }
  // gentle watercolour pools / patina
  for (let i = 0; i < 16; i++) {
    const x = rng.range(0, 1024);
    const y = rng.range(0, 1024);
    const r = rng.range(80, 340);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(${rng.chance(0.5) ? '199,172,159' : '57,43,45'},${rng.range(0.03, 0.1)})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = `rgba(${rng.chance(0.5) ? '255,242,228' : '42,31,32'},${rng.range(0.015, 0.055)})`;
    ctx.fillRect(rng.range(0, 1024), rng.range(0, 1024), rng.range(1, 3), rng.range(0.5, 2));
  }
  const tex = canvasTexture(c, renderer, { wrap: true });
  tex.repeat.set(1.9, 1.9);
  return tex;
}

function makeInnerRose() {
  // just a tiny object so the envelope has a visible interior depth
  const group = new THREE.Group();
  const cream = new THREE.MeshStandardMaterial({ color: 0xcdbca7, roughness: 0.92 });
  for (const z of [-0.9, 0.9]) {
    const fold = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.018, 0.09), cream);
    fold.position.set(0, 0.125, z);
    group.add(fold);
  }
  return group;
}

export function createTicketExperience({ tex, onClose }) {
  const overlay = document.getElementById('ticket-overlay');
  const canvas = document.getElementById('ticket-stage');
  const stageLabel = document.getElementById('ticket-stage-label');
  const stepEls = [...document.querySelectorAll('[data-ticket-step]')];
  const hintEl = document.getElementById('ticket-hint');
  const hintDetail = document.getElementById('ticket-hint-detail');
  const resetBtn = document.getElementById('ticket-reset');
  const closeButtons = [...document.querySelectorAll('[data-ticket-close]')];
  const pullMeter = document.getElementById('tear-meter');
  const pullFill = document.querySelector('.tear-meter-fill');
  const tornTag = document.getElementById('torn-tag');

  let renderer = null;
  let scene = null;
  let camera = null;
  let built = false;
  let open = false;
  let elapsed = 0;
  let staged = -1;
  let interactive = false;
  let torn = false;
  let stageRoot = null;
  let envelope = null;
  let flapPivot = null;
  let ticketGroup = null;
  let stubPivot = null;
  let stubMesh = null;
  let seal = null;
  let petalMesh = null;
  let petals = [];
  let tearState = null;
  let keyLight = null;
  let tableShadow = null;
  let hovering = false;
  let dragging = false;
  let drag = null;
  let spring = { active: false, pull: 0, vel: 0 };
  let pull = 0;
  let rawPull = 0;
  let currentStage = 'sealed';

  const MAIN_W = 2.34;
  const TICKET_H = 1.18;
  const STUB_W = 0.62;
  const GAP = 0.014;
  const TOTAL_W = MAIN_W + GAP + STUB_W;
  const stubHomeX = -TOTAL_W / 2 + MAIN_W + GAP;

  const finalTicket = {
    pos: new THREE.Vector3(0.02, 1.5, 1.95),
    rotX: -0.3,
    rotY: -0.035,
    rotZ: 0.01,
  };
  const startTicket = {
    pos: new THREE.Vector3(0.02, 0.185, 0.08),
    rotX: -Math.PI / 2,
    rotY: 0,
    rotZ: 0,
  };
  let camStart = new THREE.Vector3(0.04, 3.55, 7.5);
  let camEnd = new THREE.Vector3(0.2, 3.05, 7.9);
  let lookStart = new THREE.Vector3(0.45, 0.55, 0.1);
  let lookEnd = new THREE.Vector3(0.4, 1.05, 0.8);
  let stageOffset = 1.08;

  const botany = getBotanicalGeometries();
  const rng = createRNG(52026);

  function updateDomStage(stage) {
    if (stage === staged) return;
    staged = stage;
    const copy = {
      sealed: {
        label: '一封未拆的花笺',
        hint: '轻轻拆开花笺',
        detail: '火漆里封着一小片昆明的四月。',
        step: 0,
      },
      opening: {
        label: '信封正在展开',
        hint: '纸页慢慢松开',
        detail: '风把封口吹开了一点点。',
        step: 0,
      },
      extracting: {
        label: '花票正要出现',
        hint: '一枚花票从纸页里抽出',
        detail: '纸张互相擦过，发出很轻的声音。',
        step: 1,
      },
      ready: {
        label: '花票已送达',
        hint: '拖住右侧副券，沿虚线向右拉',
        detail: '副券带着一点拉扯的阻力，适度用力即可撕下。',
        step: 2,
      },
      resisting: {
        label: '纸边在轻轻抵抗',
        hint: '再拉一点，就能听见纸纤维的声音',
        detail: '沿虚线慢慢向右就好。',
        step: 2,
      },
      canTear: {
        label: '可以撕下了',
        hint: '松开手指，撕下这半张花票',
        detail: '副券会轻轻飘落，主票留作纪念。',
        step: 2,
      },
      torn: {
        label: '副券已经撕下',
        hint: '把春天留在票面上',
        detail: '主票仍在你手中，花香落在纸纹里。',
        step: 3,
      },
    }[stage];
    if (!copy) return;
    if (stageLabel) stageLabel.textContent = copy.label;
    if (hintEl) hintEl.textContent = copy.hint;
    if (hintDetail) hintDetail.textContent = copy.detail;
    stepEls.forEach((el, i) => {
      el.classList.toggle('active', i === copy.step);
      el.classList.toggle('done', i < copy.step || stage === 'torn');
    });
    if (tornTag) tornTag.classList.toggle('show', stage === 'torn');
    if (pullMeter) {
      pullMeter.classList.toggle('show', stage === 'ready' || stage === 'resisting' || stage === 'canTear');
    }
    if (stage === 'torn') updatePullMeter(0);
  }

  function makeTicketGroup() {
    const group = new THREE.Group();
    group.position.copy(startTicket.pos);
    group.rotation.set(startTicket.rotX, startTicket.rotY, startTicket.rotZ);

    const ticketMat = new THREE.MeshStandardMaterial({
      map: tex.ticket,
      color: 0xffffff,
      roughness: 0.82,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const mainGeo = new THREE.PlaneGeometry(MAIN_W, TICKET_H, 14, 4);
    // a very slight hand-made bow across the main ticket
    const mainPos = mainGeo.attributes.position;
    for (let i = 0; i < mainPos.count; i++) {
      const x = mainPos.getX(i);
      const y = mainPos.getY(i);
      mainPos.setZ(i, 0.014 * Math.cos((x / MAIN_W) * Math.PI) + 0.006 * Math.sin(y * 1.7));
    }
    mainGeo.computeVertexNormals();
    const mainMesh = new THREE.Mesh(mainGeo, ticketMat);
    mainMesh.position.x = -TOTAL_W / 2 + MAIN_W / 2;
    mainMesh.castShadow = true;
    mainMesh.receiveShadow = true;
    group.add(mainMesh);

    const stubMat = new THREE.MeshStandardMaterial({
      map: tex.stub,
      color: 0xffffff,
      roughness: 0.85,
      metalness: 0,
      side: THREE.DoubleSide,
    });
    const stubGeo = new THREE.PlaneGeometry(STUB_W, TICKET_H, 10, 3);
    stubGeo.translate(STUB_W / 2, 0, 0);
    // store base positions for bending
    stubGeo.userData.base = stubGeo.attributes.position.array.slice();
    const stub = new THREE.Mesh(stubGeo, stubMat);
    stub.position.set(0, 0, 0.003);
    // Lift the card's own shadow: the thin sheet otherwise throws a hard
    // black strip across the main ticket while it is being pulled.
    stub.castShadow = false;
    stub.receiveShadow = false;
    stubPivot = new THREE.Group();
    stubPivot.position.set(stubHomeX, 0, 0);
    stubPivot.add(stub);
    group.add(stubPivot);
    stubMesh = stub;

    // The perforation is printed into both paper textures; keeping it
    // flat avoids a dark row of geometry that can read as a black bar
    // when the coupon is lifted. A pale backing strip closes the thin
    // gap behind the hinge so the dark table cannot show through as a
    // heavy black line while pulling.
    const seamBacking = new THREE.Mesh(
      new THREE.PlaneGeometry(0.11, TICKET_H + 0.02),
      new THREE.MeshStandardMaterial({
        color: 0xe4d2b8,
        roughness: 0.92,
        metalness: 0,
        side: THREE.DoubleSide,
      }),
    );
    seamBacking.position.set(
      -TOTAL_W / 2 + MAIN_W + GAP / 2,
      0,
      -0.004,
    );
    group.add(seamBacking);

    // a tiny flower resting on the left of the ticket
    const flowerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.58,
      side: THREE.DoubleSide,
    });
    const flower = new THREE.Mesh(botany.flower, flowerMat);
    flower.scale.setScalar(0.42);
    flower.position.set(-TOTAL_W / 2 + 0.22, -TICKET_H / 2 + 0.18, 0.02);
    flower.rotation.set(-0.12, 0.2, 1.1);
    flower.castShadow = true;
    group.add(flower);

    return { group, mainMesh, stub, ticketMat, stubMat, flower };
  }

  function build() {
    if (built) return;
    built = true;
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(31, 1, 0.05, 100);
    camera.position.copy(camStart);
    camera.lookAt(lookStart);

    const hemi = new THREE.HemisphereLight(0xfff2e5, 0x44373d, 1.2);
    scene.add(hemi);
    const ambient = new THREE.AmbientLight(0xf4ded0, 0.3);
    scene.add(ambient);
    keyLight = new THREE.DirectionalLight(0xffe4c3, 3.2);
    keyLight.position.set(-4.5, 8.5, 6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(1536, 1536);
    keyLight.shadow.camera.left = -6;
    keyLight.shadow.camera.right = 6;
    keyLight.shadow.camera.top = 6;
    keyLight.shadow.camera.bottom = -3;
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 24;
    keyLight.shadow.bias = -0.0003;
    keyLight.shadow.normalBias = 0.03;
    keyLight.shadow.radius = 4;
    scene.add(keyLight);
    scene.add(keyLight.target);
    keyLight.target.position.set(0, 1, 0);

    const fill = new THREE.DirectionalLight(0xcbb8e2, 0.8);
    fill.position.set(5, 4, 3);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffceb1, 0.55);
    rim.position.set(4, 5, -5);
    scene.add(rim);

    // tabletop
    const tableTex = makeLinenTexture(renderer);
    tableTex.repeat.set(42, 42);
    tableTex.needsUpdate = true;
    const tableMat = new THREE.MeshStandardMaterial({
      map: tableTex,
      color: 0xe9dbcd,
      roughness: 0.9,
      metalness: 0,
    });
    // The tabletop reaches past the camera's far horizon so the stage
    // never shows a hard edge or a void behind the letter.
    const table = new THREE.Mesh(new THREE.PlaneGeometry(180, 180), tableMat);
    table.rotation.x = -Math.PI / 2;
    table.receiveShadow = true;
    table.position.set(0, 0, 0);
    scene.add(table);

    // a softly coloured runner
    const runnerMat = new THREE.MeshStandardMaterial({
      color: 0xa795a3,
      roughness: 0.88,
      metalness: 0,
    });
    const runner = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 110), runnerMat);
    runner.rotation.x = -Math.PI / 2;
    runner.position.set(0.25, 0.006, -18);
    runner.receiveShadow = true;
    scene.add(runner);

    tableShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 4.8),
      new THREE.MeshBasicMaterial({
        map: makeSoftTexture(renderer, 'round', 256),
        transparent: true,
        opacity: 0.26,
        color: 0x2e2328,
        depthWrite: false,
      }),
    );
    tableShadow.rotation.x = -Math.PI / 2;
    tableShadow.position.set(stageOffset, 0.012, 0.1);
    scene.add(tableShadow);

    stageRoot = new THREE.Group();
    stageRoot.position.x = stageOffset;
    scene.add(stageRoot);

    // envelope body
    envelope = new THREE.Group();
    envelope.position.set(0, 0.1, 0);
    stageRoot.add(envelope);
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xe5dac9,
      roughness: 0.88,
      metalness: 0,
    });
    const body = new THREE.Mesh(new RoundedBoxGeometry(3.26, 0.1, 2.16, 3, 0.04), bodyMat);
    body.position.y = 0.0;
    body.castShadow = true;
    body.receiveShadow = true;
    envelope.add(body);

    const bodyEdge = new THREE.Mesh(new THREE.BoxGeometry(3.16, 0.012, 2.06), new THREE.MeshStandardMaterial({ color: 0xd5c7b7, roughness: 0.9 }));
    bodyEdge.position.y = 0.055;
    envelope.add(bodyEdge);

    const liningTex = makeLiningTexture(renderer);
    const lining = new THREE.Mesh(
      new THREE.PlaneGeometry(3.04, 1.94),
      new THREE.MeshStandardMaterial({ map: liningTex, roughness: 0.82, side: THREE.DoubleSide }),
    );
    lining.rotation.x = -Math.PI / 2;
    lining.position.set(0, 0.063, 0);
    lining.receiveShadow = true;
    envelope.add(lining);

    // inner folds at the sides
    envelope.add(makeInnerRose());

    // ticket is initially asleep under the flap
    const made = makeTicketGroup();
    ticketGroup = made.group;
    ticketGroup.position.copy(startTicket.pos);
    ticketGroup.rotation.set(startTicket.rotX, startTicket.rotY, startTicket.rotZ);
    ticketGroup.visible = false;
    stageRoot.add(ticketGroup);
    stubMesh.userData.mainWidth = MAIN_W;

    // flap
    flapPivot = new THREE.Group();
    flapPivot.position.set(0, 0.13, -1.04);
    envelope.add(flapPivot);

    const flapTex = makeFlapTexture(renderer);
    const flapTopMat = new THREE.MeshStandardMaterial({
      map: flapTex,
      roughness: 0.86,
      metalness: 0,
      side: THREE.FrontSide,
    });
    const flapTop = new THREE.Mesh(new THREE.PlaneGeometry(3.03, 2.0), flapTopMat);
    flapTop.rotation.x = -Math.PI / 2;
    flapTop.position.set(0, 0.0, 1.0);
    flapTop.castShadow = true;
    flapTop.receiveShadow = true;
    flapPivot.add(flapTop);

    const flapBottomMat = new THREE.MeshStandardMaterial({
      map: liningTex,
      color: 0xc6bfd2,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    const flapBottom = new THREE.Mesh(new THREE.PlaneGeometry(3.03, 2.0), flapBottomMat);
    flapBottom.rotation.x = Math.PI / 2;
    flapBottom.position.set(0, -0.006, 1.0);
    flapPivot.add(flapBottom);

    // a wax seal, made from three quiet discs
    seal = new THREE.Group();
    const waxMat = new THREE.MeshStandardMaterial({ color: 0x84617f, roughness: 0.6, metalness: 0.05 });
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.15, 0.035, 24), waxMat);
    disc.position.y = 0.022;
    disc.castShadow = true;
    seal.add(disc);
    const sealRim = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.012, 5, 24), new THREE.MeshStandardMaterial({ color: 0xc9ad8f, roughness: 0.3, metalness: 0.7 }));
    sealRim.rotation.x = Math.PI / 2;
    sealRim.position.y = 0.042;
    seal.add(sealRim);
    const bloom = new THREE.Mesh(
      botany.flower,
      new THREE.MeshStandardMaterial({ vertexColors: true, color: 0x553e58, roughness: 0.5, side: THREE.DoubleSide }),
    );
    bloom.scale.setScalar(0.29);
    bloom.position.y = 0.052;
    seal.add(bloom);
    seal.position.set(0, 0.1, 1.6);
    flapPivot.add(seal);

    // a thin paper band around the sealed flap
    const bandMat = new THREE.MeshStandardMaterial({ color: 0xa88ba5, roughness: 0.8 });
    const band = new THREE.Mesh(new THREE.BoxGeometry(3.06, 0.012, 0.1), bandMat);
    band.position.set(0, 0.048, 1.52);
    flapPivot.add(band);

    // a couple of botanical props around the envelope
    makeTableProps();

    // falling petals that land on the ticket
    makeLandingPetals();

    resize();
  }

  function makeTableProps() {
    const propMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.8,
      side: THREE.DoubleSide,
    });
    // a loose stem with leaves and a few blooms, laid diagonally at one side
    const flowerMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.6,
      side: THREE.DoubleSide,
    });
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x665e4d, roughness: 0.9 });
    const group = new THREE.Group();
    group.position.set(-1.9, 0.016, 0.4);
    group.rotation.y = 0.5;
    group.rotation.z = -0.02;
    for (let s = 0; s < 4; s++) {
      const pts = [];
      const x0 = rng.range(-0.2, 0.2);
      for (let i = 0; i < 4; i++) {
        pts.push(new THREE.Vector3(x0 + i * 0.2 + rng.range(-0.08, 0.08), 0.02 + rng.range(0, 0.03), -i * 0.45 + rng.range(-0.12, 0.12)));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, 0.009, 4, false), stemMat);
      group.add(stem);
    }
    const leafMesh = new THREE.InstancedMesh(botany.canopyLeaf, propMat, 8);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < 8; i++) {
      dummy.position.set(rng.range(-0.5, 0.8), 0.02, rng.range(-0.8, 0.8));
      dummy.rotation.set(-Math.PI / 2 + rng.range(-0.2, 0.2), rng.range(0, 6.28), rng.range(-0.2, 0.2));
      dummy.scale.setScalar(rng.range(0.7, 1.2));
      dummy.updateMatrix();
      leafMesh.setMatrixAt(i, dummy.matrix);
      leafMesh.setColorAt(i, new THREE.Color(rng.chance(0.4) ? '#687259' : '#596552'));
    }
    leafMesh.instanceMatrix.needsUpdate = true;
    if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
    group.add(leafMesh);
    const bloomMesh = new THREE.InstancedMesh(botany.flower, flowerMat, 7);
    const colors = ['#a883bb', '#bc96c9', '#9873ae', '#c9a6cf'];
    for (let i = 0; i < 7; i++) {
      dummy.position.set(rng.range(-0.45, 0.85), 0.12, rng.range(-1.2, 0.55));
      dummy.rotation.set(rng.range(-0.4, 0.4), rng.range(0, 6.28), rng.range(-0.5, 0.5));
      dummy.scale.setScalar(rng.range(0.55, 0.9));
      dummy.updateMatrix();
      bloomMesh.setMatrixAt(i, dummy.matrix);
      bloomMesh.setColorAt(i, new THREE.Color(colors[i % colors.length]));
    }
    bloomMesh.instanceMatrix.needsUpdate = true;
    if (bloomMesh.instanceColor) bloomMesh.instanceColor.needsUpdate = true;
    group.add(bloomMesh);
    group.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    stageRoot.add(group);

    // static petal confetti on the table
    const petalMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.75,
      side: THREE.DoubleSide,
    });
    const petalsMesh = new THREE.InstancedMesh(botany.petal, petalMat, 25);
    const pcolors = ['#9b7aa9', '#b18fba', '#c4a3c1', '#876b9a', '#d2b0c6'];
    for (let i = 0; i < 25; i++) {
      dummy.position.set(rng.range(-4, 4), 0.012, rng.range(-3, 3));
      dummy.rotation.set(-Math.PI / 2 + rng.range(-0.14, 0.14), rng.range(0, 6.28), rng.range(-0.14, 0.14));
      dummy.scale.setScalar(rng.range(0.5, 1.0));
      dummy.updateMatrix();
      petalsMesh.setMatrixAt(i, dummy.matrix);
      petalsMesh.setColorAt(i, new THREE.Color(pcolors[i % pcolors.length]));
    }
    petalsMesh.instanceMatrix.needsUpdate = true;
    if (petalsMesh.instanceColor) petalsMesh.instanceColor.needsUpdate = true;
    petalsMesh.receiveShadow = true;
    stageRoot.add(petalsMesh);
  }

  function makeLandingPetals() {
    const mat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.65,
      side: THREE.DoubleSide,
    });
    petalMesh = new THREE.InstancedMesh(botany.petal, mat, 18);
    petalMesh.frustumCulled = false;
    petalMesh.castShadow = false;
    for (let i = 0; i < 18; i++) {
      const c = new THREE.Color(['#a77cbb', '#bd91c5', '#936caf', '#caa3c8'][i % 4]);
      petalMesh.setColorAt(i, c);
      const dummy = new THREE.Object3D();
      dummy.position.set(0, -10, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      petalMesh.setMatrixAt(i, dummy.matrix);
      petals.push({
        slot: i,
        active: false,
        landed: false,
        x: 0, y: 0, z: 0,
        target: new THREE.Vector3(),
        targetQuat: new THREE.Quaternion(),
        rot: new THREE.Euler(rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28)),
        spin: new THREE.Vector3(rng.range(-1.6, 1.6), rng.range(-1.4, 1.4), rng.range(-1.6, 1.6)),
        fall: rng.range(0.42, 0.72),
        sway: rng.range(0.08, 0.28),
        phase: rng.range(0, 6.28),
        scale: rng.range(0.28, 0.52),
      });
    }
    petalMesh.instanceMatrix.needsUpdate = true;
    if (petalMesh.instanceColor) petalMesh.instanceColor.needsUpdate = true;
    scene.add(petalMesh);
  }

  function resetPetals() {
    if (!petalMesh) return;
    const dummy = new THREE.Object3D();
    for (const p of petals) {
      p.active = false;
      p.landed = false;
      dummy.position.set(0, -10, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      petalMesh.setMatrixAt(p.slot, dummy.matrix);
    }
    petalMesh.instanceMatrix.needsUpdate = true;
  }

  function startLandingPetals() {
    if (!petalMesh) return;
    const dummy = new THREE.Object3D();
    ticketGroup.updateMatrixWorld(true);
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(ticketGroup.quaternion).normalize();
    const baseX = -MAIN_W / 2 + 0.13;
    const baseY = -TICKET_H / 2 + 0.15;
    // Perforation boundary is at local x = -TOTAL_W/2+MAIN_W.
    const rightLimit = -TOTAL_W / 2 + MAIN_W - 0.08;
    for (const p of petals) {
      // Aim only at the main ticket, not the stub. Most petals settle on
      // the margins and the quieter lower band so the printed text stays
      // readable while the paper still feels caught in the blossom rain.
      let lx;
      let ly;
      const landingBand = rng.int(0, 3);
      if (landingBand === 0) {
        lx = rng.range(-TOTAL_W / 2 + 0.08, -TOTAL_W / 2 + 0.35);
        ly = rng.range(-TICKET_H / 2 + 0.08, TICKET_H / 2 - 0.08);
      } else if (landingBand === 1) {
        lx = rng.range(rightLimit - 0.3, rightLimit - 0.04);
        ly = rng.range(-TICKET_H / 2 + 0.08, TICKET_H / 2 - 0.08);
      } else if (landingBand === 2) {
        lx = rng.range(baseX, rightLimit);
        ly = rng.range(-TICKET_H / 2 + 0.07, -TICKET_H * 0.1);
      } else {
        lx = rng.range(baseX, rightLimit);
        ly = rng.range(TICKET_H * 0.28, TICKET_H / 2 - 0.08);
      }
      const world = new THREE.Vector3(lx, ly, 0.018).applyMatrix4(ticketGroup.matrixWorld);
      p.target.copy(world.addScaledVector(normal, 0.01));
      const q = new THREE.Quaternion().setFromUnitVectors(UP, normal);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, Math.PI * 2)));
      p.targetQuat.copy(q);
      p.x = p.target.x + rng.range(-0.55, 0.55);
      p.y = p.target.y + rng.range(1.1, 3.0);
      p.z = p.target.z + rng.range(-0.35, 0.7);
      p.active = true;
      p.landed = false;
    }
  }

  function updateLandingPetals(dt, elapsed) {
    if (!petalMesh) return;
    const dummy = new THREE.Object3D();
    for (const p of petals) {
      if (!p.active) continue;
      if (!p.landed) {
        p.y -= p.fall * dt;
        p.x += Math.sin(elapsed * 0.75 + p.phase) * p.sway * dt;
        p.rot.x += p.spin.x * dt;
        p.rot.y += p.spin.y * dt;
        p.rot.z += p.spin.z * dt;
        if (p.y <= p.target.y) {
          p.y = p.target.y;
          p.x = p.target.x;
          p.z = p.target.z;
          p.landed = true;
        }
      }
      dummy.position.set(p.x, p.y, p.z);
      if (p.landed) {
        dummy.quaternion.copy(p.targetQuat);
      } else {
        dummy.rotation.copy(p.rot);
      }
      dummy.scale.setScalar(p.scale);
      dummy.updateMatrix();
      petalMesh.setMatrixAt(p.slot, dummy.matrix);
    }
    petalMesh.instanceMatrix.needsUpdate = true;
  }

  function resetStub() {
    if (!stubPivot || !stubMesh) return;
    if (stubPivot.parent !== ticketGroup) {
      scene.remove(stubPivot);
      ticketGroup.add(stubPivot);
    }
    stubPivot.position.set(stubHomeX, 0, 0.002);
    stubPivot.rotation.set(0, 0, 0);
    stubPivot.scale.set(1, 1, 1);
    stubPivot.visible = true;
    stubMesh.visible = true;
    stubMesh.material.transparent = false;
    stubMesh.material.opacity = 1;
    const arr = stubMesh.geometry.attributes.position.array;
    const base = stubMesh.geometry.userData.base;
    for (let i = 0; i < arr.length; i++) arr[i] = base[i];
    stubMesh.geometry.attributes.position.needsUpdate = true;
    stubMesh.geometry.computeVertexNormals();
    tearState = null;
    torn = false;
    spring = { active: false, pull: 0, vel: 0 };
    pull = 0;
    rawPull = 0;
    updatePullMeter(0);
  }

  function bendStub(amount, twist = 0) {
    if (!stubMesh) return;
    const geo = stubMesh.geometry;
    const pos = geo.attributes.position;
    const base = geo.userData.base;
    for (let i = 0; i < pos.count; i++) {
      const x = base[i * 3] / STUB_W;
      const y = base[i * 3 + 1] / (TICKET_H / 2);
      const z = Math.pow(x, 1.7) * amount * 0.075
        + Math.sin(y * 2.3 + x * 3.4) * amount * 0.006
        + twist * x * 0.02;
      pos.setZ(i, z);
    }
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }

  function applyStubPose() {
    if (!stubPivot || torn) return;
    stubPivot.rotation.y = -pull * 0.58;
    stubPivot.rotation.x = pull * 0.025;
    stubPivot.rotation.z = pull * 0.035;
    stubPivot.position.x = stubHomeX + pull * 0.025;
    bendStub(pull, 0);
  }

  function updatePullMeter(value) {
    if (!pullFill) return;
    pullFill.style.width = `${Math.round(clamp(value, 0, 1) * 100)}%`;
    if (pullMeter) pullMeter.classList.toggle('strong', value > 0.72);
  }

  function setStage(name) {
    if (currentStage === name) return;
    currentStage = name;
    updateDomStage(name);
  }

  function reset(immediate = false) {
    elapsed = 0;
    staged = -1;
    currentStage = 'sealed';
    interactive = false;
    configureCameraLayout(window.innerWidth / Math.max(1, window.innerHeight));
    if (stageRoot) {
      stageRoot.position.x = stageOffset;
    }
    resetStub();
    resetPetals();
    if (flapPivot) flapPivot.rotation.x = 0;
    if (ticketGroup) {
      ticketGroup.visible = false;
      ticketGroup.position.copy(startTicket.pos);
      ticketGroup.rotation.set(startTicket.rotX, startTicket.rotY, startTicket.rotZ);
    }
    if (envelope) envelope.position.set(0, 0.1, 0);
    if (camera) {
      camera.position.copy(camStart);
      camera.lookAt(lookStart);
    }
    if (resetBtn) resetBtn.classList.remove('show');
    if (tornTag) tornTag.classList.remove('show');
    updateDomStage('sealed');
    setStage('sealed');
  }

  function configureCameraLayout(aspect) {
    const portrait = aspect < 1.2;
    overlay.classList.toggle('portrait', portrait);
    if (portrait) {
      stageOffset = 0;
      const fov = 38;
      const halfTan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
      const tilt = 0.48;
      // Fit the complete ticket, with a margin, into the narrow view.
      const fit = 3.52;
      const distance = fit / (2 * halfTan * Math.max(0.34, aspect));
      lookEnd.set(0.0, 1.92, 0.58);
      camEnd.set(
        0.0,
        lookEnd.y + distance * Math.sin(tilt),
        finalTicket.pos.z + distance * Math.cos(tilt),
      );
      const fitStart = 3.62;
      const distanceStart = fitStart / (2 * halfTan * Math.max(0.34, aspect));
      lookStart.set(0.0, 0.9, 0.1);
      camStart.set(
        0.0,
        lookStart.y + distanceStart * Math.sin(tilt),
        0.16 + distanceStart * Math.cos(tilt),
      );
      if (camera) camera.fov = fov;
    } else {
      stageOffset = aspect > 1.12 ? 1.08 : 0.42;
      if (camera) camera.fov = 31;
      camStart.set(0.04, 3.55, 7.5);
      camEnd.set(0.2, 3.05, 7.9);
      lookStart.set(0.45, 0.55, 0.1);
      lookEnd.set(0.4, 1.05, 0.8);
    }
    if (stageRoot) stageRoot.position.x = stageOffset;
    if (tableShadow) tableShadow.position.x = stageOffset;
    if (camera) {
      camera.aspect = aspect;
      camera.updateProjectionMatrix();
    }
  }

  function openExperience() {
    if (!built) build();
    open = true;
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('ticket-open');
    reset();
    // ensure the canvas has its final size before the first render
    requestAnimationFrame(() => {
      resize();
      renderer.render(scene, camera);
    });
  }

  function closeExperience() {
    if (!open) return;
    open = false;
    dragging = false;
    drag = null;
    overlay.classList.remove('open');
    overlay.setAttribute('aria-hidden', 'true');
    document.body.classList.remove('ticket-open');
    if (onClose) onClose();
  }

  function resize() {
    if (!renderer) return;
    const w = overlay.clientWidth || window.innerWidth;
    const h = overlay.clientHeight || window.innerHeight;
    renderer.setSize(w, h, false);
    if (camera) {
      const aspect = w / h;
      configureCameraLayout(aspect);
      if (!open || elapsed < 0.05) {
        camera.position.copy(camStart);
        camera.lookAt(lookStart);
      }
      camera.updateProjectionMatrix();
    }
  }

  function setPointerRay(event) {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    const y = -(((event.clientY - rect.top) / rect.height) * 2 - 1);
    const rc = new THREE.Raycaster();
    rc.setFromCamera(new THREE.Vector2(x, y), camera);
    return rc;
  }

  function hitStub(event) {
    if (!stubMesh || !ticketGroup || torn) return false;
    const rc = setPointerRay(event);
    ticketGroup.updateMatrixWorld(true);
    const hits = rc.intersectObject(stubMesh, false);
    return hits.length > 0;
  }

  function onPointerDown(e) {
    if (!open || !interactive || torn) return;
    if (!hitStub(e)) return;
    dragging = true;
    drag = {
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      lastRaw: 0,
    };
    spring.active = false;
    canvas.setPointerCapture(e.pointerId);
    canvas.style.cursor = 'grabbing';
    e.preventDefault();
    setStage('ready');
  }

  function onPointerMove(e) {
    if (!open) return;
    if (!dragging) {
      if (interactive && !torn) {
        const isOver = hitStub(e);
        if (isOver !== hovering) {
          hovering = isOver;
          canvas.style.cursor = isOver ? 'grab' : 'default';
        }
      }
      return;
    }
    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    rawPull = Math.max(0, dx) + Math.max(0, dy) * 0.18;
    drag.lastRaw = rawPull;
    const target = 1 - Math.exp(-rawPull / 110);
    pull = damp(pull, target, 18, 1 / 60);
    applyStubPose();
    const meterValue = clamp(rawPull / 155, 0, 1);
    updatePullMeter(meterValue);
    if (rawPull > 145) setStage('canTear');
    else if (rawPull > 35) setStage('resisting');
    else setStage('ready');
    canvas.style.cursor = 'grabbing';
  }

  function onPointerUp(e) {
    if (!dragging) return;
    dragging = false;
    try {
      canvas.releasePointerCapture(e.pointerId);
    } catch {}
    if (rawPull > 145) {
      beginTear();
    } else {
      spring = { active: true, pull, vel: 0 };
      setStage(rawPull > 35 ? 'resisting' : 'ready');
      if (rawPull > 35) {
        setStage('ready');
      }
    }
    rawPull = 0;
    drag = null;
    canvas.style.cursor = 'grab';
    e.preventDefault();
  }

  function beginTear() {
    if (torn) return;
    torn = true;
    interactive = false;
    spring.active = false;
    // freeze the geometry in its bent state and tear it away from the main ticket
    ticketGroup.updateMatrixWorld(true);
    const worldPos = new THREE.Vector3();
    const worldQuat = new THREE.Quaternion();
    stubPivot.getWorldPosition(worldPos);
    stubPivot.getWorldQuaternion(worldQuat);
    scene.attach(stubPivot);
    stubPivot.position.copy(worldPos);
    stubPivot.quaternion.copy(worldQuat);
    tearState = {
      velocity: new THREE.Vector3(0.24, 0.28, 0.12),
      angular: new THREE.Vector3(-0.5, 0.9, -1.7),
      age: 0,
    };
    pull = 0;
    updatePullMeter(1);
    setStage('torn');
    if (resetBtn) resetBtn.classList.add('show');
    // small visual 'snap': a quickly fading bright fibre line is left on the main ticket
    const edge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.012, TICKET_H),
      new THREE.MeshBasicMaterial({ color: 0xf0e2d1, transparent: true, opacity: 0.8 }),
    );
    edge.position.set(-TOTAL_W / 2 + MAIN_W + GAP / 2, 0, 0.018);
    ticketGroup.add(edge);
    setTimeout(() => {
      if (ticketGroup) ticketGroup.remove(edge);
      edge.geometry.dispose();
      edge.material.dispose();
    }, 380);
  }

  canvas.addEventListener('pointerdown', onPointerDown);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('pointercancel', onPointerUp);
  canvas.addEventListener('pointerleave', () => {
    if (!dragging && canvas) canvas.style.cursor = 'default';
    hovering = false;
  });
  window.addEventListener('resize', () => {
    if (open) resize();
  });
  closeButtons.forEach((btn) => btn.addEventListener('click', closeExperience));
  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      if (!built) return;
      reset();
    });
  }
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && open) closeExperience();
  });

  function update(dt) {
    if (!built) return;
    if (!open) return;
    elapsed += dt;
    const t = elapsed;

    // flap opens like a held breath, paused just after the seal gives way
    const flapProgress = easeInOutCubic(clamp((t - 0.52) / 1.38, 0, 1));
    if (flapPivot) flapPivot.rotation.x = -flapProgress * 2.55;
    if (seal) {
      seal.scale.setScalar(1 - smoothstep(0.48, 0.78, t) * 0.16);
    }

    // ticket rises out of the envelope
    const p = easeInOutCubic(clamp((t - 1.1) / 1.65, 0, 1));
    if (ticketGroup) {
      ticketGroup.visible = t > 0.88;
      ticketGroup.position.lerpVectors(startTicket.pos, finalTicket.pos, p);
      ticketGroup.position.y += Math.sin(p * Math.PI) * 0.19;
      ticketGroup.position.x += Math.sin(p * Math.PI) * 0.04;
      ticketGroup.rotation.x = lerp(startTicket.rotX, finalTicket.rotX, p);
      ticketGroup.rotation.y = lerp(startTicket.rotY, finalTicket.rotY, p) + Math.sin(p * Math.PI) * -0.05;
      ticketGroup.rotation.z = lerp(startTicket.rotZ, finalTicket.rotZ, p) + Math.sin(p * Math.PI) * 0.025;
    }

    // camera moves in without ever losing the envelope
    const cp = easeInOutCubic(clamp((t - 0.3) / 2.25, 0, 1));
    camera.position.lerpVectors(camStart, camEnd, cp);
    const look = lookStart.clone().lerp(lookEnd, cp);
    camera.lookAt(look);

    if (t > 0.1 && t < 1.0) setStage('opening');
    else if (t >= 1.0 && t < 2.6) setStage('extracting');
    else if (t >= 2.6) {
      if (currentStage !== 'torn') {
        if (!interactive) {
          interactive = true;
          setStage('ready');
          startLandingPetals();
        }
      }
    }

    if (spring.active && !dragging) {
      const acc = -58 * pull - 11 * spring.vel;
      spring.vel += acc * dt;
      pull += spring.vel * dt;
      if (pull < 0) {
        pull = 0;
        spring.vel *= -0.22;
      }
      if (Math.abs(pull) < 0.002 && Math.abs(spring.vel) < 0.02) {
        pull = 0;
        spring.active = false;
      }
      applyStubPose();
    }

    if (tearState) {
      tearState.age += dt;
      tearState.velocity.y -= 4.4 * dt;
      const flutter = Math.sin(tearState.age * 17) * 0.22;
      stubPivot.position.addScaledVector(tearState.velocity, dt);
      stubPivot.rotation.x += (tearState.angular.x + flutter) * dt;
      stubPivot.rotation.y += tearState.angular.y * dt;
      stubPivot.rotation.z += (tearState.angular.z + flutter * 0.5) * dt;
      if (tearState.age > 1.8) {
        stubPivot.visible = false;
      }
    }

    updateLandingPetals(dt, t);

    // tiny idle vibration on the sealing wax before it opens
    if (t < 0.6 && seal) {
      seal.rotation.z = Math.sin(t * 20) * 0.006 * (1 - t / 0.6);
    }

    renderer.render(scene, camera);
  }

  return {
    open: openExperience,
    close: closeExperience,
    update,
    resize,
    get isOpen() {
      return open;
    },
    reset,
    _debug: {
      get scene() { return scene; },
      get camera() { return camera; },
      get renderer() { return renderer; },
      get ticket() { return ticketGroup; },
      get stub() { return stubMesh; },
      get state() {
        return { torn, interactive, pull, stage: currentStage, open };
      },
      get cameraLayout() {
        return {
          camStart: camStart.toArray(),
          camEnd: camEnd.toArray(),
          lookStart: lookStart.toArray(),
          lookEnd: lookEnd.toArray(),
          finalTicket: finalTicket.pos.toArray(),
        };
      },
    },
  };
}
