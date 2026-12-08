import * as THREE from 'three';

const V = (x, y, z) => [x, y, z];

/** A small, five-lobed jacaranda trumpet. Face normal is local +Y.
 *  Geometry-level vertex colours give the darker throat; instance colours
 *  supply the individual flower's lilac tint. */
export function makeJacarandaFlowerGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  const inner = new THREE.Color('#80619d');
  const mid = new THREE.Color('#b295c9');
  const pale = new THREE.Color('#f7e8fb');
  const throatDark = new THREE.Color('#5f4678');

  let base = 0;

  // throat / calyx
  const rings = [
    { y: -0.075, r: 0.013, c: new THREE.Color('#4e3a5c') },
    { y: -0.032, r: 0.033, c: new THREE.Color('#6b507e') },
    { y: 0.026, r: 0.052, c: new THREE.Color('#b59ac6') },
  ];
  const seg = 6;
  for (let ri = 0; ri < rings.length; ri++) {
    const ring = rings[ri];
    for (let s = 0; s < seg; s++) {
      const a = (s / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * ring.r, ring.y, Math.sin(a) * ring.r);
      col.push(ring.c.r, ring.c.g, ring.c.b);
    }
  }
  for (let ri = 0; ri < rings.length - 1; ri++) {
    for (let s = 0; s < seg; s++) {
      const a = ri * seg + s;
      const b = ri * seg + ((s + 1) % seg);
      const c = (ri + 1) * seg + s;
      const d = (ri + 1) * seg + ((s + 1) % seg);
      idx.push(a, c, b, b, c, d);
    }
  }
  base = rings.length * seg;

  // mouth disc, with a mild 5-point star shape
  const mouthCenter = pos.length / 3;
  pos.push(0, 0.024, 0);
  col.push(throatDark.r, throatDark.g, throatDark.b);
  for (let s = 0; s <= 5; s++) {
    const a = (s / 5) * Math.PI * 2;
    const r = 0.045 + 0.006 * Math.cos(a * 5);
    pos.push(Math.cos(a) * r, 0.026, Math.sin(a) * r);
    const cc = inner.clone().lerp(mid, 0.35);
    col.push(cc.r, cc.g, cc.b);
  }
  for (let s = 0; s < 5; s++) {
    idx.push(mouthCenter, mouthCenter + 1 + s, mouthCenter + 2 + s);
  }

  // five reflexed petals, built on a small grid
  const cols = 4;
  const rows = 3;
  const petalVertexBase = pos.length / 3;
  for (let p = 0; p < 5; p++) {
    const baseAngle = (p / 5) * Math.PI * 2 + Math.PI / 2 + (p % 2 === 0 ? 0.03 : -0.035);
    const localBase = pos.length / 3;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      for (let c = 0; c < cols; c++) {
        const u = (c / (cols - 1)) * 2 - 1;
        const angle = baseAngle + u * (0.21 + 0.29 * t);
        const radius =
          (0.045 + (0.116 + (p === 2 ? 0.013 : 0)) * t) *
          (1 + 0.05 * Math.cos(u * Math.PI * 2) * t * t);
        const y =
          0.026 +
          0.075 * Math.sin(t * Math.PI * 0.78) -
          0.033 * t -
          0.014 * u * u * t +
          0.006 * Math.cos(u * Math.PI);
        pos.push(Math.cos(angle) * radius, y, Math.sin(angle) * radius);
        const edgeShade = 0.94 + 0.06 * (1 - Math.abs(u));
        const cc =
          t < 0.45
            ? inner.clone().lerp(mid, 0.55 + t)
            : mid.clone().lerp(pale, Math.min(1, (t - 0.45) / 0.48));
        col.push(cc.r * edgeShade, cc.g * edgeShade, cc.b * edgeShade);
      }
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols - 1; c++) {
        const a = localBase + r * cols + c;
        const b = a + 1;
        const cc = a + cols;
        const d = cc + 1;
        idx.push(a, cc, b, b, cc, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** A broad, slightly asymmetric petal for the in-air petal drift. */
export function makePetalGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  const baseCol = new THREE.Color('#8f74ac');
  const tipCol = new THREE.Color('#edd6f4');
  const rows = [
    { t: 0.0, w: 0.016, y: 0.0 },
    { t: 0.2, w: 0.048, y: 0.012 },
    { t: 0.48, w: 0.072, y: 0.027 },
    { t: 0.73, w: 0.065, y: 0.021 },
    { t: 0.9, w: 0.043, y: 0.01 },
    { t: 1.0, w: 0.012, y: 0.0 },
  ];
  const cols = [-1, -0.45, 0.08, 0.56, 1];
  for (let r = 0; r < rows.length; r++) {
    const row = rows[r];
    const asym = 0.006 * Math.sin(r * 1.7 + 0.6);
    for (let c = 0; c < cols.length; c++) {
      const u = cols[c];
      const edge = 1 - Math.pow(Math.abs(u), 2.4);
      const wav = 1 + 0.06 * Math.cos(u * 9 + r * 1.6);
      const x = row.t * 0.255 + Math.abs(u) * 0.008;
      const z = u * row.w * wav;
      const y = row.y + 0.022 * edge * Math.sin(row.t * Math.PI) + asym * row.t;
      pos.push(x, y, z);
      const cc = baseCol.clone().lerp(tipCol, Math.pow(row.t, 0.66));
      const shade = 0.82 + edge * 0.18;
      col.push(cc.r * shade, cc.g * shade, cc.b * shade);
    }
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = r * cols.length + c;
      const b = a + 1;
      const cc = a + cols.length;
      const d = cc + 1;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Five-petal phalaenopsis-ish bloom; geometry face normal is +Y. */
export function makeOrchidGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  const centerCol = new THREE.Color('#d4c67f');
  const paleCol = new THREE.Color('#fffdf7');
  const lipCol = new THREE.Color('#c1a3c5');

  // five broad petals
  for (let p = 0; p < 5; p++) {
    const angle = (p / 5) * Math.PI * 2 + Math.PI / 2;
    const local = pos.length / 3;
    const segs = 4;
    const along = 3;
    for (let r = 0; r < along; r++) {
      const t = r / (along - 1);
      for (let c = 0; c < segs; c++) {
        const u = (c / (segs - 1)) * 2 - 1;
        const a = angle + u * (0.32 + 0.18 * t);
        const radius = (0.012 + 0.078 * t) * (1 + 0.07 * Math.cos(u * Math.PI));
        const y = 0.035 * Math.sin(t * Math.PI * 0.64) + 0.006;
        pos.push(Math.cos(a) * radius, y + 0.014 * (1 - u * u) * t, Math.sin(a) * radius);
        const cc = centerCol.clone().lerp(paleCol, Math.min(1, 0.35 + t * 0.9));
        col.push(cc.r, cc.g, cc.b);
      }
    }
    for (let r = 0; r < along - 1; r++) {
      for (let c = 0; c < segs - 1; c++) {
        const a = local + r * segs + c;
        const b = a + 1;
        const cc = a + segs;
        const d = cc + 1;
        idx.push(a, cc, b, b, cc, d);
      }
    }
  }

  // labellum, set a little lower and offset to one side
  const labBase = pos.length / 3;
  const lipAngle = -Math.PI / 2 + 0.17;
  for (let r = 0; r < 3; r++) {
    const t = r / 2;
    for (let c = 0; c < 3; c++) {
      const u = (c / 2) * 2 - 1;
      const a = lipAngle + u * (0.34 + 0.15 * t);
      const radius = 0.012 + 0.054 * t;
      pos.push(
        Math.cos(a) * radius,
        0.01 + 0.018 * Math.sin(t * Math.PI) - Math.abs(u) * 0.005,
        Math.sin(a) * radius,
      );
      const cc = lipCol.clone().lerp(paleCol, 0.35 + 0.3 * t);
      col.push(cc.r, cc.g, cc.b);
    }
  }
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      const a = labBase + r * 3 + c;
      const b = a + 1;
      const cc = a + 3;
      const d = cc + 1;
      idx.push(a, cc, b, b, cc, d);
    }
  }

  // central column
  const colBase = pos.length / 3;
  const seg = 6;
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI * 2;
    pos.push(Math.cos(a) * 0.018, 0.04, Math.sin(a) * 0.018);
    col.push(centerCol.r * 0.85, centerCol.g * 0.76, centerCol.b * 0.64);
  }
  pos.push(0, 0.052, 0);
  col.push(centerCol.r * 0.95, centerCol.g * 0.83, centerCol.b * 0.7);
  const tip = pos.length / 3 - 1;
  for (let i = 0; i < seg; i++) {
    idx.push(colBase + i, tip, colBase + ((i + 1) % seg));
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** Long, arched orchid leaf. +X is the length direction. */
export function makeOrchidLeafGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  const baseCol = new THREE.Color('#415640');
  const tipCol = new THREE.Color('#819470');
  const rows = [0, 0.2, 0.45, 0.7, 0.88, 1];
  const cols = [-1, -0.35, 0.35, 1];
  for (let r = 0; r < rows.length; r++) {
    const t = rows[r];
    const w = 0.055 * Math.sin(Math.min(1, t * 1.3) * Math.PI) * (1 - 0.25 * t);
    for (let c = 0; c < cols.length; c++) {
      const u = cols[c];
      pos.push(t * 0.5, -0.12 * t * t + 0.02 * Math.sin(t * Math.PI) + 0.025 * u * u, u * w);
      const cc = baseCol.clone().lerp(tipCol, t);
      const shade = 0.72 + 0.28 * (1 - Math.abs(u));
      col.push(cc.r * shade, cc.g * shade, cc.b * shade);
    }
  }
  for (let r = 0; r < rows.length - 1; r++) {
    for (let c = 0; c < cols.length - 1; c++) {
      const a = r * cols.length + c;
      const b = a + 1;
      const cc = a + cols.length;
      const d = cc + 1;
      idx.push(a, cc, b, b, cc, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** A feathery, pinnate canopy leaf. Length runs along +X, face towards +Y. */
export function makeCanopyLeafGeometry() {
  const pos = [];
  const col = [];
  const idx = [];
  const dark = new THREE.Color('#34453a');
  const light = new THREE.Color('#687b59');
  const pairs = 6;
  const baseIdx = 0;
  // central rib as a thin strip
  const rib = [
    [0, 0, 0, 0.003],
    [0.15, 0.016, 0, 0.002],
    [0.3, 0.014, 0, 0.002],
    [0.42, 0.008, 0, 0.001],
  ];
  for (let i = 0; i < rib.length; i++) {
    const [x, y, z, w] = rib[i];
    pos.push(x, y, z - w, x, y + 0.004, z + w);
    const cc = dark.clone().lerp(light, i / (rib.length - 1));
    col.push(cc.r, cc.g, cc.b, cc.r, cc.g, cc.b);
  }
  for (let i = 0; i < rib.length - 1; i++) {
    const a = baseIdx + i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }

  // paired leaflets
  for (let p = 0; p < pairs; p++) {
    const t = p / (pairs - 1);
    const x = 0.055 + t * 0.35;
    const y = 0.006 + Math.sin(t * Math.PI) * 0.012;
    const len = 0.065 * (1 - t * 0.48);
    const w = 0.018 * (1 - t * 0.25);
    for (const side of [-1, 1]) {
      const i0 = pos.length / 3;
      const a = x;
      const b = x + len * 0.72;
      const c = x + len;
      const z = side * 0.015;
      // diamond-ish leaflet with a raised centre
      pos.push(
        a, y, z,
        a + len * 0.35, y + 0.012, z + side * w * 0.9,
        b, y + 0.006, z + side * w,
        b, y + 0.006, z + side * w * 0.3,
        b + len * 0.2, y, z + side * 0.003,
        a + len * 0.35, y + 0.012, z + side * 0.002,
      );
      const cc = dark.clone().lerp(light, 0.22 + t * 0.62);
      for (let k = 0; k < 6; k++) col.push(cc.r, cc.g, cc.b);
      idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3, i0 + 3, i0 + 2, i0 + 4, i0 + 3, i0 + 4, i0 + 5);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  return geo;
}

/** A simple, elegant wrapping-paper cone / bouquet sleeve. */
export function makeWrapConeGeometry() {
  const geo = new THREE.ConeGeometry(0.2, 0.46, 12, 1, true);
  geo.translate(0, 0.23, 0);
  return geo;
}

let botanicalCache = null;
export function getBotanicalGeometries() {
  if (!botanicalCache) {
    botanicalCache = {
      flower: makeJacarandaFlowerGeometry(),
      petal: makePetalGeometry(),
      orchid: makeOrchidGeometry(),
      orchidLeaf: makeOrchidLeafGeometry(),
      canopyLeaf: makeCanopyLeafGeometry(),
      wrapCone: makeWrapConeGeometry(),
    };
  }
  return botanicalCache;
}

/** Add an instance to an arbitrary instanced mesh backed by an array
 *  accumulator. Keeps all blossom / leaf constructions one draw call. */
export function pushInstance(list, position, quaternion, scale, color) {
  list.push({ position, quaternion, scale, color });
}

export function buildInstancedMesh(geometry, material, list, { shadow = false, receive = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(1, list.length));
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const dummy = new THREE.Object3D();
  const c = new THREE.Color();
  for (let i = 0; i < list.length; i++) {
    const it = list[i];
    const s = typeof it.scale === 'number' ? it.scale : it.scale;
    if (typeof s === 'number') dummy.scale.setScalar(s);
    else dummy.scale.copy(s);
    dummy.position.copy(it.position);
    dummy.quaternion.copy(it.quaternion);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
    if (it.color) mesh.setColorAt(i, c.copy(it.color));
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = shadow;
  mesh.receiveShadow = receive;
  mesh.count = list.length;
  return mesh;
}
