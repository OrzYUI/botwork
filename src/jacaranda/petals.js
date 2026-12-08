import * as THREE from 'three';
import { createRNG, clamp } from './util.js';
import { getBotanicalGeometries } from './botanical.js';

const PALETTE = [
  '#b88ed0',
  '#c9a7dc',
  '#a983c5',
  '#d9b8e4',
  '#9f7cbc',
  '#c9a3c6',
  '#d7b2ce',
];

export function createPetalDrift(renderer, treeData, scene, options = {}) {
  const botany = getBotanicalGeometries();
  const rng = createRNG(880417);
  const AMBIENT = options.ambientCount ?? 52;
  const BURST = options.burstCount ?? 250;
  const TOTAL = AMBIENT + BURST;

  const geometry = botany.petal;
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    color: 0xffffff,
    roughness: 0.68,
    metalness: 0.01,
    side: THREE.DoubleSide,
    transparent: false,
  });
  // A petal catches a little more light than a heavy object would.
  material.emissive = new THREE.Color(0x1c1024);
  material.emissiveIntensity = 0.05;

  const mesh = new THREE.InstancedMesh(geometry, material, TOTAL);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  mesh.renderOrder = 6;
  scene.add(mesh);

  const clusterPoints = [];
  for (const tree of treeData) {
    for (const p of tree.clusterPoints) {
      if (p.y > 4.8) clusterPoints.push(p.clone());
    }
  }
  if (!clusterPoints.length) {
    clusterPoints.push(new THREE.Vector3(0, 8, -3));
    clusterPoints.push(new THREE.Vector3(-6, 8, -2));
    clusterPoints.push(new THREE.Vector3(7, 8, -2));
  }

  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  const petals = [];
  let burstActive = 0;

  function freshColor() {
    color.set(PALETTE[rng.int(0, PALETTE.length - 1)]);
    color.offsetHSL(rng.range(-0.015, 0.015), rng.range(-0.04, 0.03), rng.range(-0.035, 0.04));
    return color;
  }

  function pickPointNear(origin = null, spread = 1.9) {
    if (origin) {
      const result = origin.clone();
      result.x += rng.range(-spread, spread);
      result.y += rng.range(-1.25, 0.5);
      result.z += rng.range(-spread, spread);
      result.y = clamp(result.y, 3.7, 11.1);
      return result;
    }
    const base = rng.pick(clusterPoints);
    return new THREE.Vector3(
      base.x + rng.range(-1.4, 1.4),
      base.y + rng.range(-1.0, 0.4),
      base.z + rng.range(-1.1, 1.1),
    );
  }

  function initializePetal(i, kind, origin = null) {
    const p = petals[i];
    p.kind = kind;
    p.active = true;
    p.spawnOrigin = origin ? origin.clone() : null;
    let pos;
    if (kind === 'ambient') {
      const base = rng.pick(clusterPoints);
      pos = new THREE.Vector3(
        base.x + rng.range(-2.4, 2.4),
        rng.range(1.25, 10.6),
        base.z + rng.range(-2.0, 3.4),
      );
    } else {
      // Release the shower into the air in front of the crown, not deep
      // inside it where it would be hidden by the blossom mass. Some
      // petals begin already mid-fall so the gesture reads immediately.
      const o = origin || new THREE.Vector3(0, 7.4, -2.2);
      pos = new THREE.Vector3(
        o.x + rng.range(-2.7, 2.7),
        clamp(o.y + rng.range(-2.15, 1.85), 3.8, 11.2),
        o.z + rng.range(0.25, 2.8) + (rng.chance(0.28) ? rng.range(0.4, 1.4) : 0),
      );
    }
    p.baseX = pos.x;
    p.baseZ = pos.z;
    p.y = pos.y;
    p.sway = kind === 'burst' ? rng.range(0.18, 0.82) : rng.range(0.18, 0.68);
    p.sway2 = rng.range(0.05, 0.35);
    p.freq = rng.range(0.22, 0.7);
    p.freq2 = rng.range(0.13, 0.4);
    p.phase = rng.range(0, Math.PI * 2);
    p.fall = kind === 'burst' ? rng.range(0.3, 0.66) : rng.range(0.16, 0.42);
    p.spin = new THREE.Vector3(rng.range(-1.4, 1.4), rng.range(-2.1, 2.1), rng.range(-1.2, 1.2));
    p.rot = new THREE.Euler(rng.range(0, 6.28), rng.range(0, 6.28), rng.range(0, 6.28));
    p.scale = kind === 'burst' ? rng.range(0.72, 1.48) : rng.range(0.5, 1.14);
    p.sx = rng.range(0.74, 1.2);
    p.sy = rng.range(0.85, 1.22);
    p.sz = rng.range(0.8, 1.15);
    p.age = 0;
    p.life = rng.range(13, 26);
    p.wind = rng.range(-0.05, 0.09);
    p.color = freshColor().clone();
    mesh.setColorAt(i, p.color);
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  }

  for (let i = 0; i < TOTAL; i++) {
    petals.push({
      kind: i < AMBIENT ? 'ambient' : 'burst',
      active: false,
      baseX: 0,
      y: -100,
      baseZ: 0,
      sway: 0,
      sway2: 0,
      freq: 1,
      freq2: 1,
      phase: 0,
      fall: 0.2,
      spin: new THREE.Vector3(),
      rot: new THREE.Euler(),
      scale: 0,
      sx: 1,
      sy: 1,
      sz: 1,
      age: 0,
      life: 1,
      wind: 0,
      color: new THREE.Color(),
      spawnOrigin: null,
    });
    if (i < AMBIENT) {
      initializePetal(i, 'ambient');
    } else {
      // reserve burst slots, hidden
      dummy.position.set(0, -100, 0);
      dummy.scale.setScalar(0);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      dummy.position.set(0, -100, 0);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;

  function update(dt, elapsed) {
    let anyBurst = 0;
    for (let i = 0; i < TOTAL; i++) {
      const p = petals[i];
      if (!p.active) {
        dummy.position.set(0, -100, 0);
        dummy.scale.setScalar(0);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
        continue;
      }
      p.age += dt;
      p.y -= p.fall * dt;
      const t = elapsed * p.freq + p.phase;
      const x = p.baseX + Math.sin(t) * p.sway + Math.sin(elapsed * p.freq2 + p.phase * 1.7) * p.sway2 + p.wind * p.age;
      const z = p.baseZ + Math.cos(t * 0.83) * p.sway * 0.68 + Math.sin(elapsed * p.freq2 * 0.7 + 1.2) * p.sway2;
      p.rot.x += p.spin.x * dt;
      p.rot.y += p.spin.y * dt;
      p.rot.z += p.spin.z * dt;

      const groundFade = clamp((p.y - 0.55) / 0.7, 0, 1);
      const lifeFade = clamp(Math.min(p.age / 0.6, (p.life - p.age) / 1.8, 1), 0, 1);
      const scale = p.scale * groundFade * lifeFade;
      dummy.position.set(x, p.y, z);
      dummy.rotation.copy(p.rot);
      dummy.scale.set(scale * p.sx, scale * p.sy, scale * p.sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
      if (p.kind === 'burst') anyBurst++;

      if (p.y < 0.65 || p.age > p.life) {
        if (p.kind === 'ambient') {
          initializePetal(i, 'ambient');
        } else {
          p.active = false;
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    burstActive = anyBurst;
  }

  function burstAt(point, count = 170) {
    if (!point) return 0;
    let started = 0;
    // recycle any currently inactive burst slots first
    for (let i = AMBIENT; i < TOTAL && started < count; i++) {
      if (!petals[i].active) {
        initializePetal(i, 'burst', point.clone().add(new THREE.Vector3(
          rng.range(-0.5, 0.5),
          rng.range(-0.25, 0.25),
          rng.range(-0.5, 0.5),
        )));
        started++;
      }
    }
    // if the pool is already busy, gently reseed the oldest petals
    if (started < count) {
      for (let i = AMBIENT; i < TOTAL && started < count; i++) {
        initializePetal(i, 'burst', point.clone());
        started++;
      }
    }
    if (started) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }
    return started;
  }

  return {
    mesh,
    burstAt,
    update,
    get activeBurst() {
      return burstActive;
    },
    ambient: AMBIENT,
    total: TOTAL,
  };
}
