import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYOUT } from './layout.js';
import { createRNG, easeInOutCubic, clamp, makeSoftTexture, drawLeaf } from './util.js';
import { getBotanicalGeometries, buildInstancedMesh } from './botanical.js';

const UP = new THREE.Vector3(0, 1, 0);

function rb(w, h, d, r = 0.04, seg = 2) {
  return new RoundedBoxGeometry(w, h, d, seg, r);
}

function addMesh(parent, geo, mat, x, y, z, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.rot) m.rotation.set(...opts.rot);
  m.castShadow = opts.cast ?? false;
  m.receiveShadow = opts.receive ?? false;
  parent.add(m);
  return m;
}

function makeMagazine(geo, mats, tex, index, width, depth) {
  const g = new THREE.Group();
  // A magazine is built like a very thin book: the printed cover is the
  // top face, so it reads from above at any camera angle.
  const thickness = 0.028;
  const edgeMat = new THREE.MeshStandardMaterial({
    color: 0xd6c9b7,
    roughness: 0.88,
    metalness: 0,
  });
  const spineColors = [0x80678f, 0x687189, 0x8d665e];
  const spineMat = new THREE.MeshStandardMaterial({
    color: spineColors[index % spineColors.length],
    roughness: 0.8,
    metalness: 0.02,
  });
  const coverMat = new THREE.MeshBasicMaterial({
    map: tex.magazine[index],
    color: 0xffffff,
    toneMapped: false,
  });
  const coverBoard = new THREE.Mesh(
    new THREE.BoxGeometry(width, thickness, depth),
    [spineMat, spineMat, coverMat, edgeMat, edgeMat, edgeMat],
  );
  coverBoard.castShadow = true;
  coverBoard.receiveShadow = true;
  g.add(coverBoard);
  // a white page block just below gives the issue real paper thickness
  const pages = new THREE.Mesh(
    new THREE.BoxGeometry(width * 0.94, 0.01, depth * 0.94),
    mats.paper,
  );
  pages.position.y = -thickness * 0.55;
  pages.castShadow = true;
  g.add(pages);
  return g;
}

function makeWrappedBouquet(tex, mats, botany, worldToLocalOffset) {
  const g = new THREE.Group();
  const rng = createRNG(5019);

  // Two layers of creased wrapping paper flare open under the flowers.
  function makePaperSleeve(topR, bottomR, height, seed, tint) {
    const geo = new THREE.CylinderGeometry(topR, bottomR, height, 14, 4, true);
    const r2 = createRNG(seed);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i);
      const a = Math.atan2(pos.getZ(i), pos.getX(i));
      const fringe = 1 + 0.09 * Math.sin(a * 5 + y * 11) + 0.035 * Math.sin(a * 9);
      pos.setX(i, pos.getX(i) * fringe);
      pos.setZ(i, pos.getZ(i) * (fringe + 0.03 * Math.cos(a * 4)));
      pos.setY(i, y + 0.022 * Math.sin(a * 4 + 1.3) * (0.5 + y / height));
    }
    geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      map: tex.paper,
      color: tint,
      roughness: 0.94,
      metalness: 0.01,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    return mesh;
  }

  const sleeve = makePaperSleeve(0.25, 0.075, 0.34, 417, 0xcbb79d);
  sleeve.position.set(0, 0.2, 0);
  sleeve.rotation.set(0.02, 0.12, -0.06);
  g.add(sleeve);
  const outerSleeve = makePaperSleeve(0.3, 0.1, 0.25, 223, 0xd9c6ad);
  outerSleeve.position.set(-0.016, 0.27, 0.012);
  outerSleeve.rotation.set(-0.03, -0.2, 0.08);
  g.add(outerSleeve);

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x8e719b,
    roughness: 0.66,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const band = new THREE.Mesh(
    new THREE.CylinderGeometry(0.205, 0.205, 0.034, 12, 1, true),
    ribbonMat,
  );
  band.position.y = 0.265;
  g.add(band);
  for (const s of [-1, 1]) {
    const tail = new THREE.Mesh(new THREE.PlaneGeometry(0.065, 0.28), ribbonMat);
    tail.position.set(s * 0.08, 0.15, 0.155);
    tail.rotation.set(0.05, s * 0.3, s * 0.2);
    g.add(tail);
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.014, 4, 12, Math.PI * 1.6), ribbonMat);
    loop.position.set(s * 0.055, 0.29, 0.17);
    loop.rotation.set(0.4, s * 0.2, s * 0.55);
    g.add(loop);
  }

  // a tiny kraft tag tied to the ribbon
  const tagCanvas = document.createElement('canvas');
  tagCanvas.width = 192;
  tagCanvas.height = 120;
  const tctx = tagCanvas.getContext('2d');
  tctx.fillStyle = '#e9dfcd';
  tctx.fillRect(0, 0, 192, 120);
  tctx.strokeStyle = 'rgba(93,74,62,0.3)';
  tctx.strokeRect(7, 7, 178, 106);
  tctx.fillStyle = 'rgba(74,57,51,0.65)';
  tctx.font = 'italic 22px Georgia, serif';
  tctx.textAlign = 'center';
  tctx.fillText('April 26', 96, 54);
  tctx.font = '400 14px "Microsoft YaHei", sans-serif';
  tctx.fillText('给爱花的人', 96, 80);
  drawLeaf(tctx, 158, 102, 28, 7, -0.8, 'rgba(90,105,78,0.4)');
  const tagTex = new THREE.CanvasTexture(tagCanvas);
  tagTex.colorSpace = THREE.SRGBColorSpace;
  const tag = new THREE.Mesh(
    new THREE.PlaneGeometry(0.16, 0.1),
    new THREE.MeshStandardMaterial({ map: tagTex, roughness: 0.9, side: THREE.DoubleSide }),
  );
  tag.position.set(0.14, 0.18, 0.21);
  tag.rotation.set(-0.2, 0.35, -0.35);
  tag.castShadow = true;
  g.add(tag);
  const tagString = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.14, 3), ribbonMat);
  tagString.position.set(0.11, 0.245, 0.18);
  tagString.rotation.z = 0.6;
  g.add(tagString);

  // blooms emerging from the wrap
  const fList = [];
  const leafList = [];
  const palette = [
    new THREE.Color('#ad86c8'),
    new THREE.Color('#c8a5d8'),
    new THREE.Color('#9a74b7'),
    new THREE.Color('#d8b6e0'),
    new THREE.Color('#d9b2c7'),
  ];
  for (let i = 0; i < 24; i++) {
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(0.01, 0.25);
    const p = new THREE.Vector3(
      Math.cos(a) * r,
      0.38 + rng.range(0, 0.33),
      Math.sin(a) * r * 0.9,
    );
    const face = new THREE.Vector3(
      rng.range(-0.55, 0.55),
      rng.range(0.02, 0.72),
      rng.range(0.35, 1),
    ).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, Math.PI * 2)));
    fList.push({
      position: p,
      quaternion: q,
      scale: rng.range(0.48, 0.9),
      color: palette[rng.int(0, palette.length - 1)],
    });
    if (rng.chance(0.2)) {
      fList.push({
        position: p.clone().add(new THREE.Vector3(rng.range(-0.11, 0.11), rng.range(-0.05, 0.1), rng.range(-0.11, 0.11))),
        quaternion: q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, 6.28))),
        scale: rng.range(0.38, 0.62),
        color: palette[rng.int(0, palette.length - 1)],
      });
    }
  }
  const flowers = buildInstancedMesh(botany.flower, mats.flower, fList, { shadow: true });
  flowers.frustumCulled = false;
  g.add(flowers);

  for (let i = 0; i < 5; i++) {
    const a = rng.range(-3.0, 0.2);
    const p = new THREE.Vector3(Math.cos(a) * rng.range(0.16, 0.26), 0.34 + rng.range(0, 0.1), 0.07 + Math.sin(a) * 0.13);
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(rng.range(-0.5, 0.4), rng.range(0, 6.28), rng.range(-0.4, 0.4)));
    leafList.push({
      position: p,
      quaternion: q,
      scale: rng.range(0.6, 1.0),
      color: new THREE.Color(rng.chance(0.4) ? '#4f614b' : '#627457'),
    });
  }
  const leaves = buildInstancedMesh(botany.canopyLeaf, mats.leaf, leafList, { shadow: false });
  g.add(leaves);

  // a few longer leaves break the silhouette of the paper cone
  const longLeaves = [];
  for (let i = 0; i < 6; i++) {
    const a = rng.range(-2.6, -0.3);
    const p = new THREE.Vector3(Math.cos(a) * rng.range(0.13, 0.25), 0.33 + rng.range(0, 0.09), 0.06 + Math.sin(a) * 0.12);
    const q = new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(1, 0, 0),
      new THREE.Vector3(Math.cos(a) * 0.5, rng.range(-0.6, -0.2), Math.sin(a) * 0.5 + 0.4).normalize(),
    );
    longLeaves.push({
      position: p,
      quaternion: q,
      scale: rng.range(0.44, 0.7),
      color: new THREE.Color(rng.chance(0.5) ? '#55664e' : '#6d7c5e'),
    });
  }
  const leafBlades = buildInstancedMesh(botany.orchidLeaf, mats.leaf, longLeaves, { shadow: false });
  g.add(leafBlades);
  return g;
}

export function createShelter(renderer, tex, mats) {
  const root = new THREE.Group();
  root.name = 'jacaranda-shelter';
  root.position.set(LAYOUT.SHELTER.x, LAYOUT.SIDEWALK.y, LAYOUT.SHELTER.z);
  const botany = getBotanicalGeometries();
  const rng = createRNG(42680);

  const creamMetal = mats.creamPaint;
  const palePost = new THREE.MeshStandardMaterial({
    color: 0xc8bca9,
    roughness: 0.44,
    metalness: 0.2,
  });
  const roofMat = new THREE.MeshPhysicalMaterial({
    color: 0xe1d7c8,
    roughness: 0.4,
    metalness: 0.06,
    clearcoat: 0.25,
    clearcoatRoughness: 0.55,
  });

  /* roof ----------------------------------------------------------- */
  const roofY = 2.93;
  const roof = addMesh(root, rb(4.82, 0.085, 2.08, 0.075, 3), roofMat, 0, roofY, 0, {
    cast: true,
    receive: true,
  });
  const roofLip = addMesh(root, rb(4.94, 0.035, 2.2, 0.035, 2), creamMetal, 0, roofY - 0.07, 0, {
    cast: true,
  });
  // slim ribs under the roof
  for (let i = 0; i < 7; i++) {
    addMesh(
      root,
      new THREE.BoxGeometry(0.025, 0.02, 1.88),
      mats.roofUnderside,
      -2.25 + i * 0.75,
      roofY - 0.095,
      0,
    );
  }
  addMesh(root, new THREE.BoxGeometry(4.6, 0.025, 0.025), mats.champagne, 0, roofY - 0.102, 0.94);
  addMesh(root, new THREE.BoxGeometry(4.6, 0.025, 0.025), mats.champagne, 0, roofY - 0.102, -0.94);

  // thin fascia line, front and back
  for (const z of [-1.0, 1.0]) {
    addMesh(root, new THREE.BoxGeometry(4.85, 0.022, 0.025), mats.champagne, 0, roofY - 0.04, z);
  }

  /* slender posts -------------------------------------------------- */
  const postXs = [-2.22, 2.22];
  const postZs = [-0.83, 0.83];
  for (const x of postXs) {
    for (const z of postZs) {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.042, 0.052, roofY - 0.02, 8, 1),
        palePost,
      );
      post.position.set(x, (roofY - 0.02) / 2, z);
      post.castShadow = true;
      post.receiveShadow = true;
      root.add(post);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.055, 10), mats.darkChrome);
      foot.position.set(x, 0.028, z);
      root.add(foot);
      // a very slight branching bracket at the top
      const brace = new THREE.Mesh(
        new THREE.CylinderGeometry(0.017, 0.024, 0.46, 5),
        palePost,
      );
      brace.position.set(x + (x > 0 ? -0.16 : 0.16), roofY - 0.22, z + (z > 0 ? 0.1 : -0.1));
      brace.rotation.z = x > 0 ? -0.58 : 0.58;
      brace.rotation.x = z > 0 ? -0.22 : 0.22;
      brace.castShadow = true;
      root.add(brace);
    }
  }

  /* glass side panel on the left -------------------------------- */
  const sideGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.52, 2.25), mats.shelterGlass);
  sideGlass.position.set(-2.17, 1.55, 0.0);
  sideGlass.rotation.y = Math.PI / 2;
  sideGlass.renderOrder = 3;
  root.add(sideGlass);
  addMesh(root, new THREE.BoxGeometry(0.035, 2.32, 0.035), palePost, -2.17, 1.55, 0.78);
  addMesh(root, new THREE.BoxGeometry(0.035, 2.32, 0.035), palePost, -2.17, 1.55, -0.78);
  addMesh(root, new THREE.BoxGeometry(0.035, 0.035, 1.6), palePost, -2.17, 2.69, 0);
  addMesh(root, new THREE.BoxGeometry(0.035, 0.035, 1.6), palePost, -2.17, 0.42, 0);

  /* advertisement board ------------------------------------------- */
  const boardX = 1.1;
  const boardZ = -0.77;
  const boardY = 1.58;
  const boardW = 1.58;
  const boardH = 2.3;
  const board = addMesh(root, rb(boardW, boardH, 0.11, 0.045, 2), mats.adPanel, boardX, boardY, boardZ, {
    cast: true,
    receive: true,
  });
  // metal edge
  for (const s of [-1, 1]) {
    addMesh(
      root,
      new THREE.BoxGeometry(0.055, boardH + 0.035, 0.04),
      mats.posterFrame,
      boardX + s * (boardW / 2 + 0.005),
      boardY,
      boardZ + 0.075,
    );
    addMesh(
      root,
      new THREE.BoxGeometry(boardW + 0.02, 0.05, 0.04),
      mats.posterFrame,
      boardX,
      boardY + s * (boardH / 2 + 0.006),
      boardZ + 0.075,
    );
  }
  addMesh(root, new THREE.BoxGeometry(boardW, 0.04, 0.035), mats.posterFrame, boardX, 0.48, boardZ + 0.085);

  // two poster planes allow a quiet cross-fade between pages. The
  // print itself is left unlit so its ink stays saturated under the
  // bright afternoon light; the glazing above handles the reflection.
  const posterGeo = new THREE.PlaneGeometry(1.18, 1.97);
  const makePosterMat = (texture) =>
    new THREE.MeshBasicMaterial({
      map: texture,
      color: 0xe9e2da,
      transparent: true,
      opacity: 1,
      depthWrite: true,
      toneMapped: true,
    });
  const posterMatA = makePosterMat(tex.poster[0]);
  const posterMatB = makePosterMat(tex.poster[0]);
  posterMatB.opacity = 0;
  const posterA = new THREE.Mesh(posterGeo, posterMatA);
  posterA.position.set(boardX, boardY + 0.06, boardZ + 0.078);
  posterA.renderOrder = 1;
  root.add(posterA);
  const posterB = new THREE.Mesh(posterGeo, posterMatB);
  posterB.position.set(boardX, boardY + 0.06, boardZ + 0.080);
  posterB.renderOrder = 2;
  posterB.visible = false;
  root.add(posterB);

  // poster glazing and a faint sheen
  const posterGlaze = new THREE.Mesh(
    new THREE.PlaneGeometry(1.2, 1.99),
    new THREE.MeshPhysicalMaterial({
      color: 0xf2eee5,
      metalness: 0.0,
      roughness: 0.1,
      transparent: true,
      opacity: 0.09,
      depthWrite: false,
      envMapIntensity: 1.4,
      side: THREE.DoubleSide,
    }),
  );
  posterGlaze.position.set(boardX, boardY + 0.06, boardZ + 0.095);
  posterGlaze.renderOrder = 5;
  root.add(posterGlaze);
  const posterHit = addMesh(
    root,
    new THREE.PlaneGeometry(1.25, 2.02),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
    boardX,
    boardY + 0.06,
    boardZ + 0.1,
  );
  posterHit.userData.poster = true;

  // small page markers on the lower frame
  const markers = [];
  for (let i = 0; i < 3; i++) {
    const marker = new THREE.Mesh(
      new THREE.CircleGeometry(0.021, 12),
      new THREE.MeshBasicMaterial({
        color: i === 0 ? 0xd8c3df : 0x8b8590,
        transparent: true,
        opacity: i === 0 ? 0.95 : 0.5,
      }),
    );
    marker.position.set(boardX - 0.14 + i * 0.075, 0.47, boardZ + 0.11);
    root.add(marker);
    markers.push(marker);
  }

  // small brass poster lamp under the roof
  addMesh(root, new THREE.BoxGeometry(0.42, 0.045, 0.06), mats.bronze, boardX, 2.78, boardZ + 0.14);
  const lampTube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.018, 0.018, 0.57, 6),
    mats.bronze,
  );
  lampTube.position.set(boardX + 0.56, 2.61, boardZ + 0.16);
  lampTube.rotation.z = Math.PI / 2;
  root.add(lampTube);
  const posterBulb = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), mats.shelterGlow);
  posterBulb.position.set(boardX, 2.74, boardZ + 0.14);
  root.add(posterBulb);

  const shelterLight = new THREE.PointLight(0xffc286, 0.0, 5.4, 2);
  shelterLight.position.set(boardX, 2.55, boardZ + 0.45);
  root.add(shelterLight);
  const shelterBenchLight = new THREE.PointLight(0xffb973, 0.0, 4.8, 2);
  shelterBenchLight.position.set(-0.65, 2.55, 0.12);
  root.add(shelterBenchLight);

  /* bench ---------------------------------------------------------- */
  const bench = new THREE.Group();
  bench.position.set(-0.55, 0, 0.18);
  root.add(bench);

  const benchX = 3.08;
  const benchDepth = 0.57;
  const seatY = 0.46;
  const backZ = -0.27;
  const wood = mats.benchWood;
  const woodLight = mats.benchWoodLight;
  const metal = mats.iron;

  // seat slats
  for (let i = 0; i < 4; i++) {
    addMesh(
      bench,
      rb(benchX, 0.045, 0.105, 0.018, 1),
      i % 2 ? wood : woodLight,
      0,
      seatY,
      0.09 - i * 0.13,
      { cast: true, receive: true },
    );
  }
  // curved-ish back slats
  for (let i = 0; i < 4; i++) {
    const angle = 0.12 + i * 0.06;
    const slat = addMesh(
      bench,
      rb(benchX, 0.075, 0.04, 0.016, 1),
      i % 2 ? wood : woodLight,
      0,
      0.64 + i * 0.15,
      backZ - i * 0.02,
      { cast: true },
    );
    slat.rotation.x = angle;
  }
  // side frames / legs
  for (const x of [-benchX / 2 + 0.12, benchX / 2 - 0.12]) {
    addMesh(bench, rb(0.055, 0.44, 0.055, 0.017, 1), metal, x, 0.22, 0.09, { cast: true });
    addMesh(bench, rb(0.055, 0.44, 0.055, 0.017, 1), metal, x, 0.22, -0.22, { cast: true });
    addMesh(bench, rb(0.06, 0.05, 0.5, 0.015, 1), metal, x, 0.012, -0.07);
    addMesh(bench, new THREE.BoxGeometry(0.055, 0.74, 0.06), metal, x, 0.73, backZ - 0.03, { cast: true });
    addMesh(bench, new THREE.BoxGeometry(0.055, 0.055, 0.34), metal, x, 1.03, backZ - 0.09);
  }

  /* magazines, stacked and slightly fanned ------------------------ */
  const magGroup = new THREE.Group();
  magGroup.position.set(1.0, seatY + 0.03, 0.09);
  bench.add(magGroup);
  const magSpecs = [
    { w: 0.35, d: 0.47, x: -0.32, z: 0.015, r: 0.2, idx: 0, y: 0.002 },
    { w: 0.37, d: 0.49, x: 0.02, z: -0.01, r: -0.12, idx: 1, y: 0.007 },
    { w: 0.33, d: 0.45, x: 0.34, z: 0.02, r: 0.31, idx: 2, y: 0.004 },
  ];
  for (const spec of magSpecs) {
    const mag = makeMagazine(null, mats, tex, spec.idx, spec.w, spec.d);
    mag.position.set(spec.x, spec.y ?? 0, spec.z);
    mag.rotation.y = spec.r;
    mag.rotation.z = rng.range(-0.02, 0.02);
    magGroup.add(mag);
  }

  /* wrapped bouquet on the left seat ----------------------------- */
  const bouquet = makeWrappedBouquet(tex, mats, botany);
  bouquet.position.set(-1.25, seatY + 0.03, 0.04);
  bouquet.rotation.set(0.04, 0.45, -0.16);
  bouquet.scale.setScalar(1.1);
  bench.add(bouquet);
  const wrapShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.55),
    new THREE.MeshBasicMaterial({
      map: makeSoftTexture(renderer, 'round', 128),
      transparent: true,
      opacity: 0.24,
      color: 0x31272a,
      depthWrite: false,
    }),
  );
  wrapShadow.rotation.x = -Math.PI / 2;
  wrapShadow.position.set(-1.33, seatY + 0.022, 0.1);
  bench.add(wrapShadow);

  /* hanging station sign ----------------------------------------- */
  const sign = new THREE.Group();
  sign.position.set(-1.2, 0, 0);
  const signMat = new THREE.MeshStandardMaterial({
    map: tex.shelterSign,
    roughness: 0.58,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const signMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.72, 0.46), signMat);
  signMesh.position.set(0, 2.55, 0.58);
  signMesh.castShadow = true;
  sign.add(signMesh);
  // thin metal frame
  addMesh(sign, new THREE.BoxGeometry(1.75, 0.02, 0.028), mats.darkChrome, 0, 2.78, 0.58);
  addMesh(sign, new THREE.BoxGeometry(1.75, 0.02, 0.028), mats.darkChrome, 0, 2.32, 0.58);
  for (const x of [-0.84, 0.84]) {
    addMesh(sign, new THREE.BoxGeometry(0.022, 0.5, 0.028), mats.darkChrome, x, 2.55, 0.58);
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.28, 4), mats.darkChrome);
    wire.position.set(x, 2.9, 0.58);
    sign.add(wire);
  }
  root.add(sign);

  /* small details ------------------------------------------------- */
  // a tiny line map under glass at the right post
  const mapCanvas = document.createElement('canvas');
  mapCanvas.width = 512;
  mapCanvas.height = 256;
  const mapCtx = mapCanvas.getContext('2d');
  mapCtx.fillStyle = '#e8e0d1';
  mapCtx.fillRect(0, 0, 512, 256);
  mapCtx.strokeStyle = 'rgba(89,79,89,0.45)';
  mapCtx.lineWidth = 2;
  mapCtx.strokeRect(12, 12, 488, 232);
  mapCtx.fillStyle = 'rgba(68,61,72,0.7)';
  mapCtx.font = '400 29px "Microsoft YaHei", sans-serif';
  mapCtx.fillText('教场中路 · 蓝花楹花季', 35, 58);
  mapCtx.font = '400 17px Georgia, serif';
  mapCtx.fillStyle = 'rgba(68,61,72,0.5)';
  mapCtx.fillText('JACARANDA SEASON / WALKING MAP', 35, 84);
  mapCtx.strokeStyle = 'rgba(146,111,166,0.55)';
  mapCtx.lineWidth = 5;
  mapCtx.beginPath();
  mapCtx.moveTo(40, 190);
  mapCtx.bezierCurveTo(150, 120, 280, 218, 468, 145);
  mapCtx.stroke();
  for (let i = 0; i < 18; i++) {
    mapCtx.fillStyle = 'rgba(146,111,166,0.5)';
    mapCtx.beginPath();
    mapCtx.arc(60 + i * 22, 210 - Math.sin(i * 0.8) * 30, 2.5, 0, Math.PI * 2);
    mapCtx.fill();
  }
  const mapTex = new THREE.CanvasTexture(mapCanvas);
  mapTex.colorSpace = THREE.SRGBColorSpace;
  const map = new THREE.Mesh(
    new THREE.PlaneGeometry(0.68, 0.34),
    new THREE.MeshStandardMaterial({ map: mapTex, roughness: 0.8 }),
  );
  map.position.set(2.16, 1.26, 0.84);
  root.add(map);
  addMesh(root, new THREE.BoxGeometry(0.74, 0.4, 0.035), mats.posterFrame, 2.16, 1.26, 0.82);

  // tiny LED strip along the roof underside
  const stripMat = mats.shelterGlow;
  addMesh(root, new THREE.BoxGeometry(3.9, 0.012, 0.02), stripMat, 0.0, roofY - 0.11, 0.68);

  /* poster carousel state ---------------------------------------- */
  const state = {
    index: 0,
    fade: 1,
    from: 0,
    to: 0,
    automatic: true,
    elapsed: 0,
    interval: 7.4,
  };
  let onPageChanged = null;

  posterMatA.map = tex.poster[0];
  posterMatA.needsUpdate = true;

  function commit(index) {
    const target = ((index % 3) + 3) % 3;
    if (target === state.index && state.fade >= 1) return;
    state.from = state.index;
    state.to = target;
    state.fade = 0;
    state.index = target;
    state.elapsed = 0;
    posterMatB.map = tex.poster[target];
    posterMatB.needsUpdate = true;
    posterB.visible = true;
    for (let i = 0; i < 3; i++) {
      markers[i].material.color.set(i === target ? 0xd8c3df : 0x8b8590);
      markers[i].material.opacity = i === target ? 0.95 : 0.5;
    }
    if (onPageChanged) onPageChanged(target);
  }

  function setPage(index, { animate = true } = {}) {
    if (!animate) {
      const target = ((index % 3) + 3) % 3;
      state.index = target;
      state.fade = 1;
      posterMatA.map = tex.poster[target];
      posterMatA.opacity = 1;
      posterMatB.visible = false;
      for (let i = 0; i < 3; i++) {
        markers[i].material.color.set(i === target ? 0xd8c3df : 0x8b8590);
        markers[i].material.opacity = i === target ? 0.95 : 0.5;
      }
      return;
    }
    commit(index);
  }

  function next(animate = true) {
    commit(state.index + 1);
  }
  function prev() {
    commit(state.index - 1);
  }
  function pause() {
    state.automatic = false;
  }
  function resume() {
    state.automatic = true;
    state.elapsed = 0;
  }

  function update(dt, elapsed) {
    if (state.automatic) {
      state.elapsed += dt;
      if (state.elapsed > state.interval) {
        state.elapsed = 0;
        commit(state.index + 1);
      }
    }
    if (state.fade < 1) {
      state.fade = clamp(state.fade + dt / 0.72, 0, 1);
      const e = easeInOutCubic(state.fade);
      posterMatB.opacity = e;
      posterMatA.opacity = 1 - e * 0.86;
      posterB.position.z = boardZ + 0.080 + 0.003 * (1 - e);
      if (state.fade >= 1) {
        posterMatA.map = posterMatB.map;
        posterMatA.opacity = 1;
        posterMatB.opacity = 0;
        posterMatB.visible = false;
      }
    }
    // soft lamp flicker at night is applied by the atmosphere, not here
    if (posterGlaze) {
      posterGlaze.material.opacity = 0.085 + Math.sin(elapsed * 0.23) * 0.008;
    }
  }

  // Approach the board from just past the right arm of the bench — this
  // clears the foreground rail so the whole printed sheet can be read.
  const focusPose = {
    camera: new THREE.Vector3(
      boardX + LAYOUT.SHELTER.x + 1.1,
      LAYOUT.SIDEWALK.y + boardY + 0.34,
      boardZ + LAYOUT.SHELTER.z + 3.75,
    ),
    target: new THREE.Vector3(
      boardX + LAYOUT.SHELTER.x - 0.04,
      LAYOUT.SIDEWALK.y + boardY + 0.04,
      boardZ + LAYOUT.SHELTER.z,
    ),
  };

  const roofBounds = {
    minX: LAYOUT.SHELTER.x - 2.3,
    maxX: LAYOUT.SHELTER.x + 2.3,
    minZ: LAYOUT.SHELTER.z - 1.0,
    maxZ: LAYOUT.SHELTER.z + 1.0,
    y: LAYOUT.SIDEWALK.y + roofY + 0.05,
  };

  return {
    group: root,
    poster: {
      planes: [posterA, posterB],
      hit: posterHit,
      board,
      setPage,
      next,
      prev,
      pause,
      resume,
      state,
      focusPose,
    },
    bench,
    roofBounds,
    shelterLight,
    shelterBenchLight,
    posterBulb,
    update,
    setPageChangedCallback(cb) {
      onPageChanged = cb;
    },
    pageTitles: [
      { title: '把四月留在站台', en: 'JACARANDA NOTES / 01' },
      { title: '花间慢车', en: 'THE SLOW BUS / 02' },
      { title: '给春天的一封信', en: 'LETTERS FROM KUNMING / 03' },
    ],
  };
}
