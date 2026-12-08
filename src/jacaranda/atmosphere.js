import * as THREE from 'three';
import { LAYOUT, LAMPS } from './layout.js';
import {
  createRNG,
  damp,
  clamp,
  makeSoftTexture,
  makeGlowTexture,
  makeCanvas,
  smoothstep,
} from './util.js';

const MODES = {
  day: {
    label: '晴日',
    hemiSky: '#fff4e4',
    hemiGround: '#a99a94',
    hemi: 0.58,
    keyColor: '#fff0d8',
    key: 2.28,
    keyPos: [-11, 15, 11],
    fillColor: '#d8d0ef',
    fill: 0.16,
    fillPos: [10, 8, 12],
    rimColor: '#b7c7ec',
    rim: 0.34,
    rimPos: [8, 12, -12],
    ambientColor: '#efe2d8',
    ambient: 0.11,
    exposure: 0.9,
    fogColor: '#e5dade',
    fogDensity: 0.005,
    spot: 0,
    lampPoint: 0,
    poolOpacity: 0,
    glowOpacity: 0,
    busInterior: 0.0,
    busEmissive: 0.18,
    cabinEmissive: 0.25,
    shelterLight: 0,
    shelterEmissive: 0.03,
    windowGlow: 0.0,
    dappleOpacity: 0.84,
    backdropFar: ['#c4b7cd', 0.32],
    backdropMid: ['#b6a8b6', 0.34],
    backdropCity: ['#978b9e', 0.34],
    veilColor: '#fff8ed',
    veilOpacity: 0.34,
    sunColor: '#ffe7c3',
    sunOpacity: 0.46,
    sunScale: 13,
    envIntensity: 1.0,
  },
  dusk: {
    label: '晚霞',
    hemiSky: '#f3d0d4',
    hemiGround: '#776879',
    hemi: 0.88,
    keyColor: '#ffb28e',
    key: 2.1,
    keyPos: [-14, 8.5, 10],
    fillColor: '#d7bde2',
    fill: 0.34,
    fillPos: [11, 7, 11],
    rimColor: '#ffc4b0',
    rim: 0.64,
    rimPos: [8, 8, -12],
    ambientColor: '#e4cbd2',
    ambient: 0.2,
    exposure: 1.08,
    fogColor: '#dcc3cb',
    fogDensity: 0.006,
    spot: 1.2,
    lampPoint: 0.7,
    poolOpacity: 0.08,
    glowOpacity: 0.12,
    busInterior: 0.24,
    busEmissive: 0.55,
    cabinEmissive: 0.9,
    shelterLight: 0.35,
    shelterEmissive: 0.3,
    windowGlow: 0.055,
    dappleOpacity: 0.68,
    backdropFar: ['#d1b3c1', 0.38],
    backdropMid: ['#bf9fae', 0.4],
    backdropCity: ['#9b7f8e', 0.4],
    veilColor: '#f9d7d2',
    veilOpacity: 0.36,
    sunColor: '#ffbc9c',
    sunOpacity: 0.65,
    sunScale: 17,
    envIntensity: 0.82,
  },
  night: {
    label: '花夜',
    hemiSky: '#7581b5',
    hemiGround: '#1b1b2c',
    hemi: 0.48,
    keyColor: '#aeb9ff',
    key: 0.7,
    keyPos: [7, 14, -9],
    fillColor: '#6f6091',
    fill: 0.23,
    fillPos: [-8, 8, 10],
    rimColor: '#c5a8ff',
    rim: 0.32,
    rimPos: [11, 10, -8],
    ambientColor: '#6e78a0',
    ambient: 0.15,
    exposure: 0.94,
    fogColor: '#222334',
    fogDensity: 0.01,
    spot: 92,
    lampPoint: 11,
    poolOpacity: 0.74,
    glowOpacity: 0.95,
    busInterior: 4.2,
    busEmissive: 3.1,
    cabinEmissive: 3.6,
    shelterLight: 3.1,
    shelterEmissive: 2.9,
    windowGlow: 0.2,
    dappleOpacity: 0.24,
    backdropFar: ['#3d3a55', 0.5],
    backdropMid: ['#333046', 0.55],
    backdropCity: ['#504b66', 0.5],
    veilColor: '#4d4866',
    veilOpacity: 0.22,
    sunColor: '#dce1ff',
    sunOpacity: 0.36,
    sunScale: 9.5,
    envIntensity: 0.34,
  },
};

function makeEnvironment(renderer) {
  const c = makeCanvas(1024, 512);
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  sky.addColorStop(0, '#f4eae3');
  sky.addColorStop(0.42, '#eee8e4');
  sky.addColorStop(0.58, '#d8d0d7');
  sky.addColorStop(0.78, '#b7a9ad');
  sky.addColorStop(1, '#8e7770');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);
  // soft window-like highlights for body reflections
  const blobs = [
    [250, 130, 260, 70, 'rgba(255,248,228,0.4)'],
    [760, 180, 300, 85, 'rgba(255,235,221,0.32)'],
    [520, 310, 500, 70, 'rgba(205,192,210,0.22)'],
  ];
  for (const [x, y, rx, ry, color] of blobs) {
    const g = ctx.createRadialGradient(x, y, 0, x, y, rx);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(255,255,255,0)');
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
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const env = pmrem.fromEquirectangular(tex).texture;
  tex.dispose();
  pmrem.dispose();
  return env;
}

function makeLampPost(renderer, index, spec, mats, glowTex) {
  const rng = createRNG(2200 + index * 77);
  const g = new THREE.Group();
  const base = new THREE.Vector3(spec.x, LAYOUT.SIDEWALK.y, spec.z);
  g.position.copy(base);

  const lean = spec.lean;
  const h = spec.height;
  const polePts = [
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(lean * 0.08, h * 0.25, 0.02),
    new THREE.Vector3(lean * 0.26, h * 0.54, 0.02),
    new THREE.Vector3(lean * 0.44, h * 0.78, -0.01),
    new THREE.Vector3(lean * 0.58, h * 0.92, -0.02),
    new THREE.Vector3(lean * 0.9, h, 0.06),
    new THREE.Vector3(lean * 1.03, h + 0.17, 0.11),
  ];
  const poleCurve = new THREE.CatmullRomCurve3(polePts);
  const pole = new THREE.Mesh(
    new THREE.TubeGeometry(poleCurve, 24, 0.038, 7, false),
    mats.lampMetal,
  );
  pole.castShadow = true;
  pole.receiveShadow = true;
  g.add(pole);
  // taper toward the top with a small conical sleeve
  const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.043, 0.7, 7), mats.lampMetal);
  sleeve.position.set(lean * 0.5, h * 0.86, 0.0);
  sleeve.rotation.z = -0.06;
  g.add(sleeve);

  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, 0.11, 10), mats.iron);
  foot.position.y = 0.055;
  foot.castShadow = true;
  g.add(foot);
  const baseRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.015, 4, 12), mats.bronze);
  baseRing.rotation.x = Math.PI / 2;
  baseRing.position.y = 0.112;
  g.add(baseRing);

  // a gently curved arm and a small bell shade
  const headPos = new THREE.Vector3(lean * 1.03, h + 0.17, 0.11);
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(lean * 0.9, h, 0.06),
    new THREE.Vector3(lean * 1.02, h + 0.18, 0.11),
    new THREE.Vector3(lean * 1.18, h + 0.13, 0.24),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.022, 5, false), mats.lampMetal);
  g.add(arm);
  const shade = new THREE.Mesh(
    new THREE.CylinderGeometry(0.055, 0.17, 0.16, 10, 1, true),
    mats.lampMetal,
  );
  shade.position.set(lean * 1.18, h + 0.06, 0.24);
  shade.castShadow = true;
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 7), mats.lampGlow);
  bulb.position.set(lean * 1.18, h + 0.005, 0.24);
  g.add(bulb);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 5), mats.bronze);
  cap.position.set(lean * 1.18, h + 0.15, 0.24);
  g.add(cap);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: glowTex,
      color: new THREE.Color(0xffc584),
      transparent: true,
      depthWrite: false,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  glow.position.set(lean * 1.18, h + 0.03, 0.25);
  glow.scale.set(2.35, 2.35, 1);
  g.add(glow);

  // A small warm point under the shade picks out the nearest blossoms
  // and leaves; it is intentionally local rather than a broad stage beam.
  const lampPoint = new THREE.PointLight(0xffb570, 0, 9.5, 2);
  lampPoint.position.set(lean * 1.18, h + 0.02, 0.24);
  g.add(lampPoint);

  // one narrow, downward pool. The upper part grazes the lower blossoms.
  const armTargetX = spec.x + lean * 1.18;
  const armTargetZ = spec.z + 0.24;
  const spot = new THREE.SpotLight(0xffc083, 0, 21, 0.58, 0.82, 1.55);
  spot.position.set(lean * 1.18, h + 0.05, 0.24);
  spot.target.position.set(spec.aim[0] - spec.x, spec.aim[1] - LAYOUT.SIDEWALK.y, spec.aim[2] - spec.z);
  g.add(spot);
  g.add(spot.target);

  // a small frosted pool on the paving
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(4.2, 2.7),
    new THREE.MeshBasicMaterial({
      map: makeSoftTexture(renderer, 'pool', 256),
      color: 0xffb064,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(spec.aim[0] + rng.range(-0.25, 0.25), LAYOUT.SIDEWALK.y + 0.05, spec.aim[2]);
  pool.renderOrder = 2;
  // add to the root scene, not the rotated lamp group
  const poolWrapper = new THREE.Group();
  poolWrapper.add(pool);

  // a second pool, smaller and further up the pavement
  const pool2 = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 1.7),
    pool.material.clone(),
  );
  pool2.material.opacity = 0;
  pool2.rotation.x = -Math.PI / 2;
  pool2.position.set(spec.aim[0] + 1.2, LAYOUT.SIDEWALK.y + 0.052, Math.min(1.0, spec.aim[2] - 0.6));
  pool2.material.color.set(0xffc98d);
  pool2.renderOrder = 2;
  poolWrapper.add(pool2);

  return {
    group: g,
    spot,
    point: lampPoint,
    glow,
    pool: poolWrapper,
    headPos,
    poolMat: pool.material,
    pool2Mat: pool2.material,
  };
}

function makeContactShadow(renderer, w, h, opacity = 0.3) {
  const mat = new THREE.MeshBasicMaterial({
    map: makeSoftTexture(renderer, 'round', 256),
    transparent: true,
    opacity,
    color: 0x2c2328,
    depthWrite: false,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  mesh.rotation.x = -Math.PI / 2;
  mesh.renderOrder = 1;
  return mesh;
}

export function createAtmosphere(scene, renderer, refs) {
  const { street, bus, shelter, trees, tex, mats } = refs;
  const env = makeEnvironment(renderer);
  scene.environment = env;

  const hemi = new THREE.HemisphereLight(0xfff5e7, 0xb9aba4, 1.05);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xf8eee4, 0.15);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xfff2dc, 2.35);
  key.position.set(-11, 17, 13);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -18;
  key.shadow.camera.right = 18;
  key.shadow.camera.top = 17;
  key.shadow.camera.bottom = -8;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 55;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 4;
  key.target.position.set(0, 1.5, -1.2);
  scene.add(key);
  scene.add(key.target);

  const fill = new THREE.DirectionalLight(0xe3d7f2, 0.23);
  fill.position.set(10, 8, 12);
  scene.add(fill);
  const rim = new THREE.DirectionalLight(0xc8d4f4, 0.44);
  rim.position.set(8, 12, -12);
  scene.add(rim);

  scene.fog = new THREE.FogExp2(0xe8dfe2, 0.0045);

  /* lamps --------------------------------------------------------- */
  const glowTex = makeGlowTexture(renderer, '255,212,158', 128);
  const lampGroup = new THREE.Group();
  lampGroup.name = 'street-lamps';
  const lamps = [];
  for (let i = 0; i < LAMPS.length; i++) {
    const lamp = makeLampPost(renderer, i, LAMPS[i], mats, glowTex);
    lampGroup.add(lamp.group);
    lampGroup.add(lamp.pool);
    lamps.push(lamp);
  }
  scene.add(lampGroup);

  /* contact shadows ------------------------------------------------ */
  const shadows = new THREE.Group();
  shadows.name = 'contact-shadows';
  const busShadow = makeContactShadow(renderer, 11.2, 4.1, 0.45);
  busShadow.position.set(LAYOUT.BUS.x + 0.1, LAYOUT.ROAD.y + 0.014, LAYOUT.BUS.z + 0.2);
  shadows.add(busShadow);
  const shelterShadow = makeContactShadow(renderer, 5.7, 3.1, 0.22);
  shelterShadow.position.set(LAYOUT.SHELTER.x, LAYOUT.SIDEWALK.y + 0.03, LAYOUT.SHELTER.z + 0.15);
  shadows.add(shelterShadow);
  const benchShadow = makeContactShadow(renderer, 3.7, 1.25, 0.27);
  benchShadow.position.set(LAYOUT.SHELTER.x - 0.5, LAYOUT.SIDEWALK.y + 0.04, LAYOUT.SHELTER.z + 0.18);
  shadows.add(benchShadow);
  for (const b of trees.treeBases) {
    const sh = makeContactShadow(renderer, 2.2, 1.6, 0.32);
    sh.position.set(b[0], LAYOUT.SIDEWALK.y + 0.025, b[1]);
    shadows.add(sh);
  }
  for (const lamp of lamps) {
    const sh = makeContactShadow(renderer, 0.8, 0.8, 0.3);
    sh.position.set(lamp.group.position.x, LAYOUT.SIDEWALK.y + 0.024, lamp.group.position.z);
    shadows.add(sh);
  }
  scene.add(shadows);

  const state = {
    mode: 'day',
    target: { ...MODES.day },
    current: { ...MODES.day },
    transition: 0,
    shadowFrames: 0,
    elapsed: 0,
    modeNames: ['day', 'dusk', 'night'],
    onChange: null,
  };

  // small golden glow behind the bus windows, just enough to stain the road
  const busSpill = new THREE.PointLight(0xffba77, 0, 5.2, 2);
  busSpill.position.set(LAYOUT.BUS.x - 3.2, LAYOUT.ROAD.y + 1.9, LAYOUT.BUS.z + 1.4);
  scene.add(busSpill);
  const shelterSpill = new THREE.PointLight(0xffc38a, 0, 4.2, 2);
  shelterSpill.position.set(-4.25, 2.3, 1.2);
  scene.add(shelterSpill);

  const colorTargets = {
    hemiSky: new THREE.Color(),
    hemiGround: new THREE.Color(),
    keyColor: new THREE.Color(),
    fillColor: new THREE.Color(),
    rimColor: new THREE.Color(),
    ambientColor: new THREE.Color(),
    fogColor: new THREE.Color(),
    veilColor: new THREE.Color(),
    sunColor: new THREE.Color(),
    farColor: new THREE.Color(),
    midColor: new THREE.Color(),
    cityColor: new THREE.Color(),
  };

  function applyMode(modeName, immediate = false) {
    const m = MODES[modeName] || MODES.day;
    state.mode = modeName;
    state.target = { ...m };
    if (immediate) {
      state.current = { ...m };
    }
    document.body.dataset.mode = modeName;
    renderer.shadowMap.needsUpdate = true;
    state.shadowFrames = 90;
    if (state.onChange) state.onChange(modeName);
  }

  function update(dt, elapsed) {
    state.elapsed = elapsed;
    const current = state.current;
    const target = state.target;
    const lambda = 1.35;
    // numeric values ease into place; colour values are handled separately
    for (const keyName of [
      'hemi', 'key', 'fill', 'rim', 'ambient', 'exposure', 'fogDensity',
      'spot', 'lampPoint', 'poolOpacity', 'glowOpacity', 'busInterior',
      'busEmissive', 'cabinEmissive', 'shelterLight', 'shelterEmissive',
      'windowGlow', 'dappleOpacity', 'veilOpacity', 'sunOpacity', 'sunScale',
      'envIntensity',
    ]) {
      current[keyName] = damp(current[keyName], target[keyName], lambda, dt);
    }

    // colors
    hemi.color.lerp(new THREE.Color(target.hemiSky), 1 - Math.exp(-lambda * dt));
    hemi.groundColor.lerp(new THREE.Color(target.hemiGround), 1 - Math.exp(-lambda * dt));
    key.color.lerp(new THREE.Color(target.keyColor), 1 - Math.exp(-lambda * dt));
    fill.color.lerp(new THREE.Color(target.fillColor), 1 - Math.exp(-lambda * dt));
    rim.color.lerp(new THREE.Color(target.rimColor), 1 - Math.exp(-lambda * dt));
    ambient.color.lerp(new THREE.Color(target.ambientColor), 1 - Math.exp(-lambda * dt));
    scene.fog.color.lerp(new THREE.Color(target.fogColor), 1 - Math.exp(-lambda * dt));

    hemi.intensity = current.hemi;
    ambient.intensity = current.ambient;
    key.intensity = current.key;
    fill.intensity = current.fill;
    rim.intensity = current.rim;
    key.position.lerp(new THREE.Vector3(...target.keyPos), 1 - Math.exp(-lambda * dt));
    fill.position.lerp(new THREE.Vector3(...target.fillPos), 1 - Math.exp(-lambda * dt));
    rim.position.lerp(new THREE.Vector3(...target.rimPos), 1 - Math.exp(-lambda * dt));
    scene.fog.density = current.fogDensity;
    renderer.toneMappingExposure = current.exposure;

    // backdrop paper theatre
    const bd = street.backdrop;
    if (bd) {
      bd.far.material.color.lerp(new THREE.Color(target.backdropFar[0]), 1 - Math.exp(-lambda * dt));
      bd.mid.material.color.lerp(new THREE.Color(target.backdropMid[0]), 1 - Math.exp(-lambda * dt));
      bd.cityMat.color.lerp(new THREE.Color(target.backdropCity[0]), 1 - Math.exp(-lambda * dt));
      bd.far.material.opacity = damp(bd.far.material.opacity, target.backdropFar[1], lambda, dt);
      bd.mid.material.opacity = damp(bd.mid.material.opacity, target.backdropMid[1], lambda, dt);
      bd.cityMat.opacity = damp(bd.cityMat.opacity, target.backdropCity[1], lambda, dt);
      bd.veilMat.color.lerp(new THREE.Color(target.veilColor), 1 - Math.exp(-lambda * dt));
      bd.veilMat.opacity = current.veilOpacity;
      bd.sunMat.color.lerp(new THREE.Color(target.sunColor), 1 - Math.exp(-lambda * dt));
      bd.sunMat.opacity = current.sunOpacity;
      bd.sun.material.opacity = current.sunOpacity;
      bd.sun.scale.setScalar(current.sunScale);
    }

    // lamp and window glow
    for (const lamp of lamps) {
      lamp.spot.intensity = current.spot;
      lamp.point.intensity = current.lampPoint;
      lamp.glow.material.opacity = current.glowOpacity * 0.82;
      lamp.poolMat.opacity = current.poolOpacity;
      lamp.pool2Mat.opacity = current.poolOpacity * 0.42;
    }
    mats.shelterGlow.emissiveIntensity = current.shelterEmissive;
    mats.lampGlow.emissiveIntensity = 0.1 + current.shelterEmissive * 1.35;
    mats.busInteriorGlow.emissiveIntensity = current.busEmissive;
    mats.windowGlow.opacity = current.windowGlow;
    mats.busInteriorGlow.needsUpdate = true;
    bus.interiorLight.intensity = current.busInterior;
    bus.cabinPointLights?.forEach((light) => {
      light.intensity = current.busInterior * 0.72;
    });
    bus.cabinLights?.forEach((light) => {
      light.material.emissiveIntensity = current.cabinEmissive;
    });
    shelter.shelterLight.intensity = current.shelterLight;
    if (shelter.shelterBenchLight) shelter.shelterBenchLight.intensity = current.shelterLight * 0.85;
    busSpill.intensity = current.busInterior * 0.55;
    shelterSpill.intensity = current.shelterLight * 0.4;
    if (bus.nightWindows) {
      for (const panel of bus.nightWindows.children) panel.material.opacity = current.windowGlow;
    }

    // glass and paint lose a little of their daylight gloss at night
    mats.lavenderPaint.envMapIntensity = current.envIntensity * 0.9;
    mats.busGlass.envMapIntensity = current.envIntensity * 1.5 + 0.1;
    mats.busGlassTint.envMapIntensity = current.envIntensity * 1.05;
    mats.orchid.envMapIntensity = current.envIntensity;

    if (trees.group.userData.shade) {
      trees.group.userData.shade.material.opacity = current.dappleOpacity;
    }

    // shadows are static; refresh them only during an easing light change
    if (state.shadowFrames > 0) {
      state.shadowFrames--;
      if (state.shadowFrames % 3 === 0) renderer.shadowMap.needsUpdate = true;
    }
  }

  function stepMode(direction = 1) {
    const i = state.modeNames.indexOf(state.mode);
    const next = (i + direction + state.modeNames.length) % state.modeNames.length;
    applyMode(state.modeNames[next]);
  }
  function setMode(modeName) {
    if (!MODES[modeName]) return;
    applyMode(modeName);
  }

  applyMode('day', true);
  state.shadowFrames = 90;

  return {
    lights: { hemi, ambient, key, fill, rim, lamps, busSpill, shelterSpill },
    lamps,
    setMode,
    stepMode,
    update,
    state,
    modes: MODES,
    env,
  };
}
