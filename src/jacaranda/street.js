import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { LAYOUT } from './layout.js';
import {
  makeSoftTexture,
  makeCanvas,
  canvasTexture,
  createRNG,
  roundedRectPath,
} from './util.js';

function addPlane(w, h, mat, x, y, z, rot = -Math.PI / 2) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.rotation.x = rot;
  mesh.position.set(x, y, z);
  mesh.receiveShadow = true;
  return mesh;
}

function makeRoadMarkingTexture(renderer) {
  const c = makeCanvas(512, 256);
  const ctx = c.getContext('2d');
  const rng = createRNG(842);
  ctx.clearRect(0, 0, 512, 256);
  ctx.fillStyle = 'rgba(237,229,208,0.72)';
  ctx.font = '600 162px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('BUS', 256, 170);
  ctx.font = '400 40px Georgia, serif';
  ctx.letterSpacing = '10px';
  ctx.fillText('JACARANDA', 256, 224);
  // worn paint
  for (let i = 0; i < 600; i++) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0,0,0,${rng.range(0.08, 0.6)})`;
    ctx.fillRect(rng.range(0, 512), rng.range(0, 256), rng.range(1, 8), rng.range(1, 4));
  }
  ctx.globalCompositeOperation = 'source-over';
  return canvasTexture(c, renderer);
}

function makeStopMarkTexture(renderer) {
  const c = makeCanvas(1024, 384);
  const ctx = c.getContext('2d');
  const rng = createRNG(5541);
  ctx.clearRect(0, 0, 1024, 384);
  ctx.strokeStyle = 'rgba(243,235,213,0.82)';
  ctx.lineWidth = 7;
  ctx.setLineDash([36, 22]);
  roundedRectPath(ctx, 22, 22, 980, 340, 8);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(243,235,213,0.52)';
  ctx.lineWidth = 2;
  roundedRectPath(ctx, 42, 42, 940, 300, 4);
  ctx.stroke();

  ctx.fillStyle = 'rgba(244,236,216,0.82)';
  ctx.textAlign = 'center';
  ctx.font = 'italic 400 110px Georgia, serif';
  ctx.fillText('K2', 511, 172);
  ctx.font = '400 43px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = 'rgba(244,236,216,0.75)';
  ctx.letterSpacing = '7px';
  ctx.fillText('蓝 花 楹 站', 512, 241);
  ctx.font = '400 22px Georgia, serif';
  ctx.letterSpacing = '9px';
  ctx.fillStyle = 'rgba(244,236,216,0.5)';
  ctx.fillText('JACARANDA STOP', 512, 281);

  // scuff and wear
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1600; i++) {
    ctx.fillStyle = `rgba(0,0,0,${rng.range(0.05, 0.55)})`;
    ctx.fillRect(rng.range(0, 1024), rng.range(0, 384), rng.range(1, 8), rng.range(1, 3));
  }
  ctx.globalCompositeOperation = 'source-over';
  return canvasTexture(c, renderer);
}

function createParkingMarkings(renderer, mats) {
  const g = new THREE.Group();
  g.name = 'parking-markings';
  const lineMat = mats.paintLine;
  const dashX = 0.63;
  const gapX = 0.38;
  const startX = -0.95;
  const endX = 11.35;
  const zA = 2.14;
  const zB = 6.58;
  const width = 0.055;

  const lineGeo = new THREE.PlaneGeometry(1, 1);
  const addStrip = (x, z, sx, sz, mat = lineMat) => {
    const m = new THREE.Mesh(lineGeo, mat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.716, z);
    m.scale.set(sx, sz, 1);
    m.receiveShadow = true;
    g.add(m);
  };

  for (let x = startX; x < endX; x += dashX + gapX) {
    const w = Math.min(dashX, endX - x);
    if (w < 0.05) break;
    addStrip(x + w / 2, zA, w, width);
    addStrip(x + w / 2, zB, w, width);
  }
  for (let z = zA; z < zB; z += dashX + gapX) {
    const w = Math.min(dashX, zB - z);
    if (w < 0.05) break;
    addStrip(startX, z + w / 2, width, w);
    addStrip(endX, z + w / 2, width, w);
  }

  // small corner ticks
  for (const [x, z] of [
    [startX, zA],
    [startX, zB],
    [endX, zA],
    [endX, zB],
  ]) {
    addStrip(x + 0.28 * Math.sign(endX - startX), z, 0.55, width * 1.1, mats.paintLineDim);
  }

  // painted destination, set on an angle so it belongs to the road
  const decal = new THREE.Mesh(
    new THREE.PlaneGeometry(2.45, 1.18),
    new THREE.MeshBasicMaterial({
      map: makeRoadMarkingTexture(renderer),
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
      toneMapped: true,
      color: 0xdcd3bd,
    }),
  );
  decal.rotation.x = -Math.PI / 2;
  decal.rotation.z = -0.035;
  decal.position.set(8.6, 0.718, 6.14);
  g.add(decal);

  // The painted stop box in front of the shelter gives the narrow road
  // a purpose and stops the left side from reading as empty asphalt.
  const stopMark = new THREE.Mesh(
    new THREE.PlaneGeometry(5.45, 2.05),
    new THREE.MeshBasicMaterial({
      map: makeStopMarkTexture(renderer),
      transparent: true,
      depthWrite: false,
      opacity: 0.96,
      toneMapped: true,
      color: 0xf6eedc,
    }),
  );
  stopMark.rotation.x = -Math.PI / 2;
  stopMark.rotation.z = 0.006;
  stopMark.position.set(-5.1, 0.718, 3.12);
  g.add(stopMark);

  // faint parking-stop bar under the bus rear
  addStrip(11.02, 4.35, 0.08, 4.15, mats.paintLineDim);

  return g;
}

function createCurb(renderer, mats) {
  const group = new THREE.Group();
  const { z0, z1, top } = LAYOUT.CURB;
  const count = 21;
  const total = 26.7;
  const seg = total / count;
  const geo = new THREE.BoxGeometry(seg - 0.022, top - LAYOUT.TOP, z1 - z0);
  const inst = new THREE.InstancedMesh(geo, mats.stone, count);
  inst.castShadow = true;
  inst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const rng = createRNG(6611);
  const col = new THREE.Color();
  for (let i = 0; i < count; i++) {
    dummy.position.set(-total / 2 + seg * (i + 0.5), LAYOUT.TOP + (top - LAYOUT.TOP) / 2, (z0 + z1) / 2);
    dummy.rotation.y = 0;
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
    const v = rng.range(0.9, 1.02);
    col.setRGB(v, v * 0.985, v * 0.95);
    inst.setColorAt(i, col);
  }
  inst.instanceMatrix.needsUpdate = true;
  if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
  group.add(inst);

  // gutter seam / shadow beside curb
  const gutter = new THREE.Mesh(
    new THREE.PlaneGeometry(total, 0.16),
    new THREE.MeshStandardMaterial({ color: 0x222833, roughness: 1 }),
  );
  gutter.rotation.x = -Math.PI / 2;
  gutter.position.set(0, LAYOUT.ROAD.y + 0.008, z1 + 0.08);
  group.add(gutter);

  // slim pale stone edge along top of curb
  const cap = new THREE.Mesh(
    new THREE.BoxGeometry(total, 0.022, z1 - z0 + 0.035),
    mats.stoneLight,
  );
  cap.position.set(0, top + 0.011, (z0 + z1) / 2);
  cap.receiveShadow = true;
  group.add(cap);

  return group;
}

function createDrain(renderer, mats, x = -1.95, z = 1.82) {
  const g = new THREE.Group();
  const w = 1.02;
  const d = 0.48;
  const y = LAYOUT.ROAD.y + 0.014;

  // dark recess
  const recess = new THREE.Mesh(
    new THREE.PlaneGeometry(w, d),
    new THREE.MeshStandardMaterial({ color: 0x12161a, roughness: 0.8, metalness: 0.2 }),
  );
  recess.rotation.x = -Math.PI / 2;
  recess.position.set(x, y, z);
  g.add(recess);

  // frame
  const frameThickness = 0.04;
  for (const [sx, sz, px, pz] of [
    [w, frameThickness, x, z - d / 2],
    [w, frameThickness, x, z + d / 2],
    [frameThickness, d, x - w / 2, z],
    [frameThickness, d, x + w / 2, z],
  ]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(sx, 0.022, sz), mats.iron);
    frame.position.set(px, y + 0.01, pz);
    frame.castShadow = true;
    g.add(frame);
  }

  // drainage slots (instanced little bars)
  const slotGeo = new THREE.BoxGeometry(w - 0.11, 0.015, 0.022);
  const slots = new THREE.InstancedMesh(slotGeo, mats.ironSoft, 8);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 8; i++) {
    dummy.position.set(x, y + 0.007, z - 0.17 + i * 0.048);
    dummy.updateMatrix();
    slots.setMatrixAt(i, dummy.matrix);
  }
  slots.instanceMatrix.needsUpdate = true;
  g.add(slots);

  // damp stain
  const stain = new THREE.Mesh(
    new THREE.PlaneGeometry(w * 2.2, d * 2.7),
    new THREE.MeshBasicMaterial({
      map: makeSoftTexture(renderer, 'round', 128),
      transparent: true,
      opacity: 0.18,
      color: 0x1a1d26,
      depthWrite: false,
    }),
  );
  stain.rotation.x = -Math.PI / 2;
  stain.position.set(x + 0.1, y + 0.002, z + 0.12);
  g.add(stain);

  return g;
}

function createManhole(mats, x, z) {
  const g = new THREE.Group();
  const y = LAYOUT.ROAD.y + 0.008;
  const cover = new THREE.Mesh(
    new THREE.CircleGeometry(0.4, 32),
    new THREE.MeshStandardMaterial({ color: 0x3b3c40, roughness: 0.62, metalness: 0.5 }),
  );
  cover.rotation.x = -Math.PI / 2;
  cover.position.set(x, y, z);
  cover.receiveShadow = true;
  g.add(cover);

  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.34, 0.018, 5, 32),
    new THREE.MeshStandardMaterial({ color: 0x5e5b58, roughness: 0.5, metalness: 0.55 }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, y + 0.012, z);
  g.add(ring);

  for (let i = 0; i < 6; i++) {
    const bar = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 0.008, 0.018),
      new THREE.MeshStandardMaterial({ color: 0x2a2b2e, roughness: 0.7, metalness: 0.3 }),
    );
    bar.position.set(x, y + 0.014, z - 0.22 + i * 0.088);
    bar.rotation.y = 0.24;
    g.add(bar);
  }
  return g;
}

/** A smooth, low-contrast paper mountain ridge. The silhouette is
 *  intentionally simple — just enough to suggest distance. */
function makePaperMountain(width, baseY, peaks, color, opacity, seed) {
  const rng = createRNG(seed);
  const ridge = [];
  ridge.push(new THREE.Vector3(-width / 2 - 0.5, baseY - 0.4, 0));
  for (let i = 0; i < peaks.length; i++) {
    const [x, y] = peaks[i];
    const prevX = i === 0 ? -width / 2 : peaks[i - 1][0];
    ridge.push(new THREE.Vector3((prevX + x) * 0.5, baseY + rng.range(0.25, 0.75), 0));
    ridge.push(new THREE.Vector3(x, y, 0));
  }
  ridge.push(new THREE.Vector3(width / 2 + 0.5, baseY - 0.2, 0));
  const ridgeCurve = new THREE.CatmullRomCurve3(ridge, false, 'centripetal');
  const samples = ridgeCurve.getPoints(110);

  const shape = new THREE.Shape();
  shape.moveTo(-width / 2 - 0.5, -6);
  shape.lineTo(samples[0].x, samples[0].y);
  for (let i = 1; i < samples.length; i++) shape.lineTo(samples[i].x, samples[i].y);
  shape.lineTo(width / 2 + 0.5, -6);
  shape.closePath();
  const geo = new THREE.ShapeGeometry(shape, 4);
  const mat = new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -6;
  return mesh;
}

function makeCityTexture(renderer) {
  const w = 2048;
  const h = 512;
  const c = makeCanvas(w, h);
  const ctx = c.getContext('2d');
  const rng = createRNG(94021);
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  let x = -30;
  while (x < w + 30) {
    const bw = rng.range(22, 90);
    const bh = rng.range(50, 270);
    const top = h - bh;
    if (rng.chance(0.22)) {
      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      const tw = rng.range(48, 130);
      ctx.fillRect(x + (bw - tw) / 2, top + rng.range(0, 28), tw, bh);
    }
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillRect(x, top, bw, bh);
    // stepped roof / water tank / antenna
    if (rng.chance(0.3)) {
      const stepH = rng.range(8, 28);
      ctx.fillRect(x + bw * 0.18, top - stepH, bw * 0.55, stepH);
    }
    if (rng.chance(0.12)) {
      ctx.fillRect(x + bw * 0.48, top - rng.range(22, 60), 2.5, 60);
    }
    // window grids: cut a few tiny warm/transparent holes, not too many
    ctx.globalCompositeOperation = 'destination-out';
    for (let wy = top + 18; wy < h - 18; wy += 18) {
      for (let wx = x + 9; wx < x + bw - 8; wx += 15) {
        if (rng.chance(0.17)) {
          ctx.fillStyle = `rgba(0,0,0,${rng.range(0.25, 0.7)})`;
          ctx.fillRect(wx, wy, rng.range(2, 5), rng.range(2, 5));
        }
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    x += bw + rng.range(2, 17);
  }
  // soften the top edge of the city strip a touch
  const grad = ctx.createLinearGradient(0, 0, 0, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.4)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, 60);
  ctx.globalCompositeOperation = 'source-over';
  return canvasTexture(c, renderer, { srgb: false });
}

function createBackdrop() {
  const g = new THREE.Group();
  g.name = 'paper-backdrop';

  const far = makePaperMountain(
    62,
    2.2,
    [
      [-23, 8.8], [-14, 7.2], [-6, 9.8], [3, 6.9], [12, 9.4], [22, 7.5],
    ],
    new THREE.Color(0xbdb0c7),
    0.3,
    778,
  );
  far.position.z = -18.5;
  far.position.y = 0.25;
  far.renderOrder = -7;
  g.add(far);

  const mid = makePaperMountain(
    52,
    1.2,
    [
      [-21, 4.7], [-13, 6.2], [-5, 3.9], [5, 5.6], [14, 3.8], [23, 5.2],
    ],
    new THREE.Color(0xb0a2b2),
    0.34,
    912,
  );
  mid.position.z = -14.2;
  mid.position.y = 0.35;
  mid.renderOrder = -6;
  g.add(mid);

  // a very quiet city skyline printed on a single paper strip
  const cityMat = new THREE.MeshBasicMaterial({
    map: makeCityTexture(),
    color: new THREE.Color(0x958b9f),
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    toneMapped: true,
  });
  const city = new THREE.Mesh(new THREE.PlaneGeometry(46, 10.5), cityMat);
  city.position.set(0, 3.0, -10.8);
  city.renderOrder = -5;
  g.add(city);

  // layered gauze veils: just soft vertical gradients, no frame
  const veilCanvas = makeCanvas(1024, 512);
  const vctx = veilCanvas.getContext('2d');
  const grad = vctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, 'rgba(255,250,245,0)');
  grad.addColorStop(0.3, 'rgba(255,250,245,0.26)');
  grad.addColorStop(0.62, 'rgba(239,231,235,0.18)');
  grad.addColorStop(1, 'rgba(250,244,240,0)');
  vctx.fillStyle = grad;
  vctx.fillRect(0, 0, 1024, 512);
  const sideFade = vctx.createLinearGradient(0, 0, 1024, 0);
  sideFade.addColorStop(0, 'rgba(0,0,0,0)');
  sideFade.addColorStop(0.18, 'rgba(0,0,0,1)');
  sideFade.addColorStop(0.82, 'rgba(0,0,0,1)');
  sideFade.addColorStop(1, 'rgba(0,0,0,0)');
  vctx.globalCompositeOperation = 'destination-in';
  vctx.fillStyle = sideFade;
  vctx.fillRect(0, 0, 1024, 512);
  const veilTex = new THREE.CanvasTexture(veilCanvas);
  veilTex.colorSpace = THREE.SRGBColorSpace;
  const veilMat = new THREE.MeshBasicMaterial({
    map: veilTex,
    transparent: true,
    opacity: 0.45,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const veil1 = new THREE.Mesh(new THREE.PlaneGeometry(38, 19), veilMat);
  veil1.position.set(-5, 9.4, -9.4);
  veil1.renderOrder = -2;
  g.add(veil1);
  const veil2 = new THREE.Mesh(new THREE.PlaneGeometry(28, 16), veilMat);
  veil2.position.set(12.5, 8.2, -8.4);
  veil2.rotation.z = -0.025;
  veil2.renderOrder = -2;
  g.add(veil2);

  // soft paper sun / moon; tinted by atmosphere state
  const sunCanvas = makeCanvas(256, 256);
  const sctx = sunCanvas.getContext('2d');
  const sg = sctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  sg.addColorStop(0, 'rgba(255,245,222,0.78)');
  sg.addColorStop(0.16, 'rgba(255,239,212,0.42)');
  sg.addColorStop(0.5, 'rgba(255,231,211,0.1)');
  sg.addColorStop(1, 'rgba(255,231,211,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 256, 256);
  const sunTex = new THREE.CanvasTexture(sunCanvas);
  sunTex.colorSpace = THREE.SRGBColorSpace;
  const sunMat = new THREE.SpriteMaterial({
    map: sunTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.52,
    toneMapped: false,
  });
  const sun = new THREE.Sprite(sunMat);
  sun.scale.set(13, 13, 1);
  sun.position.set(9.5, 11.7, -18);
  sun.renderOrder = -7;
  g.add(sun);

  return { group: g, far, mid, city, cityMat, veilMat, veil1, veil2, sun, sunMat };
}

export function createStreet(renderer, tex, mats) {
  const root = new THREE.Group();
  root.name = 'street';

  // plinth: it reaches a little below the surface line so the layered
  // wood side reads as a real object edge rather than a dark line
  const base = new THREE.Mesh(
    new RoundedBoxGeometry(LAYOUT.W, 0.92, LAYOUT.D, 4, 0.09),
    mats.woodFront,
  );
  base.position.y = LAYOUT.TOP - 0.46;
  base.castShadow = true;
  base.receiveShadow = true;
  root.add(base);

  // thin dark reveal beneath the wood gives the plinth a crafted edge
  const under = new THREE.Mesh(
    new THREE.BoxGeometry(LAYOUT.W - 0.24, 0.04, LAYOUT.D - 0.24),
    mats.woodDark,
  );
  under.position.y = -0.2;
  root.add(under);

  // a small maker's plaque on the front edge of the wooden plinth
  const plaqueCanvas = makeCanvas(768, 112);
  const plaqueCtx = plaqueCanvas.getContext('2d');
  plaqueCtx.fillStyle = '#b69a74';
  plaqueCtx.fillRect(0, 0, 768, 112);
  const plaqueGrad = plaqueCtx.createLinearGradient(0, 0, 0, 112);
  plaqueGrad.addColorStop(0, 'rgba(255,246,224,0.24)');
  plaqueGrad.addColorStop(0.55, 'rgba(95,72,54,0.06)');
  plaqueGrad.addColorStop(1, 'rgba(64,45,33,0.2)');
  plaqueCtx.fillStyle = plaqueGrad;
  plaqueCtx.fillRect(0, 0, 768, 112);
  plaqueCtx.strokeStyle = 'rgba(65,46,36,0.5)';
  plaqueCtx.lineWidth = 2;
  plaqueCtx.strokeRect(7, 7, 754, 98);
  plaqueCtx.fillStyle = 'rgba(54,38,31,0.78)';
  plaqueCtx.font = '500 27px Georgia, serif';
  plaqueCtx.textAlign = 'center';
  plaqueCtx.fillText('JACARANDA STATION  ·  KUNMING', 384, 46);
  plaqueCtx.font = '400 19px "Microsoft YaHei", sans-serif';
  plaqueCtx.fillStyle = 'rgba(54,38,31,0.64)';
  plaqueCtx.fillText('蓝花楹 · 午后车站   NO. 07   /   04 · 2026', 384, 79);
  const plaqueTex = canvasTexture(plaqueCanvas, renderer);
  const plaque = new THREE.Mesh(
    new THREE.PlaneGeometry(2.65, 0.385),
    new THREE.MeshStandardMaterial({
      map: plaqueTex,
      color: 0xffffff,
      metalness: 0.48,
      roughness: 0.34,
      toneMapped: true,
    }),
  );
  plaque.position.set(5.9, 0.2, LAYOUT.D / 2 + 0.012);
  root.add(plaque);
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      const screw = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0x5a4639, metalness: 0.7, roughness: 0.3 }),
      );
      screw.position.set(5.9 + sx * 1.22, 0.2 + sy * 0.15, LAYOUT.D / 2 + 0.024);
      screw.scale.z = 0.45;
      root.add(screw);
    }
  }

  // sidewalk top
  const sidewalk = addPlane(
    26.7,
    LAYOUT.SIDEWALK.z1 - LAYOUT.SIDEWALK.z0,
    mats.sidewalk,
    0,
    LAYOUT.SIDEWALK.y,
    (LAYOUT.SIDEWALK.z0 + LAYOUT.SIDEWALK.z1) / 2,
  );
  sidewalk.receiveShadow = true;
  root.add(sidewalk);

  // a stone edge band along the back of the pavement
  const backBand = new THREE.Mesh(new THREE.BoxGeometry(26.7, 0.045, 0.12), mats.stoneDark);
  backBand.position.set(0, LAYOUT.TOP + 0.012, -7.03);
  root.add(backBand);

  // road top
  const road = addPlane(
    26.7,
    LAYOUT.ROAD.z1 - LAYOUT.ROAD.z0,
    mats.asphalt,
    0,
    LAYOUT.ROAD.y,
    (LAYOUT.ROAD.z0 + LAYOUT.ROAD.z1) / 2,
  );
  root.add(road);

  root.add(createCurb(renderer, mats));
  root.add(createParkingMarkings(renderer, mats));
  root.add(createDrain(renderer, mats, -1.95, 1.82));
  root.add(createDrain(renderer, mats, 12.05, 1.82));
  root.add(createManhole(mats, -4.7, 5.94));

  // tactile strip at the front edge of the pavement, near the stop
  const tactile = new THREE.Group();
  const tactileMat = new THREE.MeshStandardMaterial({ color: 0xc3ac8b, roughness: 0.92 });
  for (let i = 0; i < 17; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.29), tactileMat);
    bar.position.set(-7.9 + i * 0.12, LAYOUT.SIDEWALK.y + 0.012, 0.93);
    tactile.add(bar);
  }
  root.add(tactile);

  // contact shadow under the floating plinth
  const contact = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 23),
    new THREE.MeshBasicMaterial({
      map: makeSoftTexture(renderer, 'round', 256),
      transparent: true,
      color: 0x2f252e,
      opacity: 0.46,
      depthWrite: false,
    }),
  );
  contact.rotation.x = -Math.PI / 2;
  contact.position.set(0, -0.34, -0.1);
  contact.renderOrder = -10;
  root.add(contact);

  const backdrop = createBackdrop();
  root.add(backdrop.group);

  return { group: root, backdrop, base };
}
