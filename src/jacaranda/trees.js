import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYOUT, TREE_CONFIGS } from './layout.js';
import { createRNG, clamp, lerp } from './util.js';
import { getBotanicalGeometries, buildInstancedMesh } from './botanical.js';

const UP = new THREE.Vector3(0, 1, 0);
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

/** A tapered tube that keeps a natural, slightly uneven radius. */
function taperedTube(points, r0, r1, radialSegments = 5, uvRepeat = 1.6) {
  const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
  const tubularSegments = Math.max(4, points.length * 5);
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions = [];
  const normals = [];
  const uvs = [];
  const indices = [];
  const totalLength = curve.getLength();

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPoint(t);
    const n = frames.normals[i];
    const b = frames.binormals[i];
    const taper = Math.pow(t, 0.86);
    const radius = lerp(r0, r1, taper) * (1 + 0.035 * Math.sin(t * 19 + r0 * 10));
    for (let j = 0; j <= radialSegments; j++) {
      const a = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(a);
      const cos = Math.cos(a);
      const nx = n.x * cos + b.x * sin;
      const ny = n.y * cos + b.y * sin;
      const nz = n.z * cos + b.z * sin;
      positions.push(p.x + nx * radius, p.y + ny * radius, p.z + nz * radius);
      const l = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / l, ny / l, nz / l);
      uvs.push(j / radialSegments, (t * totalLength) / uvRepeat);
    }
  }
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * (radialSegments + 1) + j;
      const b = a + radialSegments + 1;
      indices.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function curveThrough(start, end, bendUp = 0.6, lateral = 0.2, rng) {
  const d = end.clone().sub(start);
  const c1 = start.clone().addScaledVector(d, 0.33);
  c1.y += bendUp * 0.7;
  c1.x += rng.range(-lateral, lateral);
  c1.z += rng.range(-lateral, lateral);
  const c2 = start.clone().addScaledVector(d, 0.68);
  c2.y += bendUp * 0.24;
  c2.x += rng.range(-lateral * 0.8, lateral * 0.8);
  c2.z += rng.range(-lateral * 0.8, lateral * 0.8);
  const end2 = end.clone();
  end2.x += rng.range(-lateral * 0.22, lateral * 0.22);
  end2.z += rng.range(-lateral * 0.22, lateral * 0.22);
  return [start, c1, c2, end2];
}

/* ------------------------------------------------------------------ */
/* Flowers                                                             */
/* ------------------------------------------------------------------ */

const TREE_PALETTES = [
  ['#bca4d2', '#ad94c9', '#9f88c0', '#cab0dc', '#a795b7', '#9184ba', '#c1adc3', '#d2b8d3'],
  ['#b59dce', '#a78fc5', '#9b84bc', '#c7add9', '#b09fb7', '#8e85b8', '#c9b4d2', '#cdb3c9'],
  ['#b9a1d1', '#aa93c7', '#9a83bd', '#cbb2db', '#b19fb5', '#8b82b6', '#cbb6d2', '#d1b7cb'],
  ['#bda6d3', '#af96c9', '#a089c1', '#ccb4dd', '#b8a4ba', '#9489bb', '#c8b3d1', '#d2b6cd'],
  ['#b7a0cf', '#a991c4', '#9e87bd', '#c7afd9', '#b3a0b7', '#8981b3', '#cab4d2', '#d3b9cd'],
];

const FLOWER_UNIT = 0.19;

function makeFlowerCluster(builder, center, tangent, level, opts = {}) {
  const rng = builder.rng;
  const cfg = builder.cfg;

  // preserve occasional bare branch segments, but let the crown breathe
  // with blossom rather than expose the whole skeleton
  if (!opts.force && rng.chance(level >= 4 ? 0.055 : 0.035)) return 0;

  // canopy holes give the tree air and let branches read
  if (!opts.force) {
    for (const gap of cfg.gaps) {
      const dx = center.x - gap[0];
      const dy = center.y - gap[1];
      const dz = center.z - gap[2];
      const dist = Math.hypot(dx, dy, dz);
      if (dist < gap[3]) {
        const p = 0.78 - (dist / gap[3]) * 0.28;
        if (rng.chance(p)) return 0;
      }
    }
  }

  const topness = clamp((center.y - (cfg.canopy.center[1] - cfg.canopy.radius[1] * 0.7)) / (cfg.canopy.radius[1] * 1.5), 0, 1);
  const isEdge = opts.edge ?? false;
  let count;
  if (rng.chance(0.13)) count = rng.int(12, 17);
  else if (rng.chance(0.41)) count = rng.int(7, 11);
  else count = rng.int(3, 7);
  count = Math.max(2, Math.round(count * (0.94 + (isEdge ? 0.15 : 0))));

  const hanging = rng.chance(0.23 + (level >= 4 ? 0.17 : 0.06));
  const palette = TREE_PALETTES[builder.paletteIndex % TREE_PALETTES.length];
  const tangentN = tangent.clone().normalize();
  const lateral = new THREE.Vector3(-tangentN.z, 0, tangentN.x).normalize();
  if (lateral.lengthSq() < 0.1) lateral.set(1, 0, 0);

  // two or three sub-stems give each panicle an irregular axis
  const clusterAxis = new THREE.Vector3(
    rng.range(-0.32, 0.32),
    hanging ? rng.range(-1.0, -0.3) : rng.range(-0.3, 0.4),
    rng.range(-0.28, 0.38),
  ).normalize();

  const sizeBase = (opts.small ? 0.33 : 0.46) * (0.84 + rng.range(0, 0.4));
  const spread = new THREE.Vector3(
    rng.range(0.8, 1.2) * sizeBase,
    (hanging ? rng.range(1.25, 1.9) : rng.range(0.5, 1.05)) * sizeBase,
    rng.range(0.72, 1.15) * sizeBase,
  );

  const outerAnchor = center.clone().sub(builder.C);
  const outward = new THREE.Vector3(
    outerAnchor.x / builder.R.x,
    (outerAnchor.y / builder.R.y) * 0.55,
    outerAnchor.z / builder.R.z,
  ).normalize();
  if (!Number.isFinite(outward.x)) outward.set(0, 0, 1);

  // cooler, deeper flowers inside the canopy; grey-lilac and a little
  // pink-lilac turn toward the sun
  let baseHexIndex = rng.int(0, palette.length - 1);
  if (topness > 0.62 && rng.chance(0.52)) {
    baseHexIndex = rng.pick([0, 3, 6, 7]);
  } else if (topness < 0.32 && rng.chance(0.55)) {
    baseHexIndex = rng.pick([2, 4, 5, 1]);
  }

  for (let i = 0; i < count; i++) {
    // irregular, vertically elongated little spray
    const radial = Math.sqrt(rng.next()) * (opts.small ? 0.22 : 0.38);
    const a = rng.range(0, Math.PI * 2);
    const off = new THREE.Vector3(Math.cos(a) * radial * spread.x, 0, Math.sin(a) * radial * spread.z);
    const hang = hanging ? rng.next() * spread.y : rng.range(-0.4, 0.6) * spread.y;
    const p = center.clone().add(off).addScaledVector(clusterAxis, hang);
    // small lateral dispersal from the panicle axis
    p.x += rng.range(-0.055, 0.055) + tangentN.x * rng.range(-0.06, 0.09);
    p.y += rng.range(-0.032, 0.032);
    p.z += rng.range(-0.055, 0.055) + tangentN.z * rng.range(-0.06, 0.09);

    const face = outward.clone().multiplyScalar(0.56).add(
      V3(
        rng.range(-0.7, 0.7) + tangentN.x * 0.18,
        hanging ? rng.range(-0.8, -0.09) : rng.range(-0.34, 0.7),
        rng.range(-0.7, 0.7) + tangentN.z * 0.18 + 0.16,
      ),
    ).normalize();
    const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
    q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, Math.PI * 2)));

    const color = new THREE.Color(palette[baseHexIndex]);
    color.offsetHSL(
      cfg.hueShift + rng.range(-0.006, 0.006),
      rng.range(-0.022, 0.018),
      rng.range(-0.035, 0.032) + (topness - 0.5) * 0.03,
    );

    const s = rng.range(0.72, 1.08) * (opts.small ? 0.78 : 1);
    builder.flowers.push({
      position: p,
      quaternion: q,
      scale: s,
      color,
    });

    // occasional almost-open flower turned to catch a little more light
    if (rng.chance(0.09)) {
      const q2 = q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, 6.28)));
      builder.flowers.push({
        position: p.clone().add(V3(rng.range(-0.08, 0.08), rng.range(-0.06, 0.2), rng.range(-0.08, 0.08))),
        quaternion: q2,
        scale: s * rng.range(0.68, 0.88),
        color: color.clone().offsetHSL(0, -0.04, 0.055),
      });
    }
  }

  // leaves only as little glimpses, never a solid green mass
  if (rng.chance(hanging ? 0.24 : 0.36)) {
    const leafCount = rng.int(1, 2);
    for (let l = 0; l < leafCount; l++) {
      const face = new THREE.Vector3(
        rng.range(-0.7, 0.7),
        rng.range(-0.35, 0.5),
        rng.range(-0.4, 1),
      ).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, Math.PI * 2)));
      builder.leaves.push({
        position: center.clone().add(V3(rng.range(-0.42, 0.42), rng.range(-0.36, 0.28), rng.range(-0.4, 0.4))),
        quaternion: q,
        scale: rng.range(0.82, 1.32),
        color: new THREE.Color(rng.pick(['#b7c1a8', '#c5cdb6', '#9daa91', '#acb89e', '#8f9d83'])),
      });
    }
  }

  builder.clusterCount += 1;
  builder.clusterPoints.push(center.clone());
  return count;
}

/* ------------------------------------------------------------------ */
/* Tree builder                                                        */
/* ------------------------------------------------------------------ */

class TreeBuilder {
  constructor(cfg, index) {
    this.cfg = cfg;
    this.index = index;
    this.rng = createRNG(cfg.seed);
    this.paletteIndex = index;
    this.C = V3(...cfg.canopy.center);
    this.R = V3(...cfg.canopy.radius);
    this.groundY = LAYOUT.SIDEWALK.y + 0.008;
    this.branchGeos = [];
    this.branches = [];
    this.flowers = [];
    this.leaves = [];
    this.clusterPoints = [];
    this.clusterCount = 0;
    this.hitSpheres = [];
    this.endpoints = [];
    this.buildTrunk();
  }

  clampToCanopy(p, margin = 1.045) {
    const d = p.clone().sub(this.C);
    const nx = d.x / this.R.x;
    const ny = d.y / this.R.y;
    const nz = d.z / this.R.z;
    const l = Math.sqrt(nx * nx + ny * ny + nz * nz);
    if (l > margin) {
      const s = margin / l;
      p.copy(this.C).add(d.multiplyScalar(s));
    }
    const minY = this.groundY + 4.65;
    if (p.y < minY) p.y = minY + this.rng.range(0, 0.36);
    // keep the outermost twigs inside the plinth's generous edge overhang
    p.x = clamp(p.x, -13.45, 13.45);
    p.z = clamp(p.z, -7.0, 2.45);
    return p;
  }

  addBranch(points, r0, r1, level, meta = {}) {
    const radial = level === 0 ? 8 : level === 1 ? 6 : level === 2 ? 5 : level === 3 ? 4 : 3;
    const geo = taperedTube(points, r0, r1, radial, level <= 1 ? 2.2 : 1.2);
    this.branchGeos.push(geo);
    // approximate a curve for children and flower placement
    const curve = new THREE.CatmullRomCurve3(points, false, 'centripetal');
    const branch = {
      curve,
      points,
      r0,
      r1,
      level,
      parent: meta.parent || null,
      length: curve.getLength(),
      end: curve.getPoint(1),
      start: curve.getPoint(0),
      children: 0,
    };
    this.branches.push(branch);
    if (level >= 2) this.endpoints.push(branch.end.clone());
    return branch;
  }

  buildTrunk() {
    const cfg = this.cfg;
    const rng = this.rng;
    const bx = cfg.base[0];
    const bz = cfg.base[1];
    const topY = this.groundY + cfg.trunkH;
    const leanX = cfg.lean[0];
    const leanZ = cfg.lean[1];
    const twist = cfg.twist;
    const r = cfg.trunkRadius;

    const pts = [
      V3(bx, this.groundY - 0.24, bz),
      V3(bx + leanX * 0.03 + rng.range(-0.085, 0.085), this.groundY + cfg.trunkH * 0.14, bz + leanZ * 0.02 + rng.range(-0.05, 0.05)),
      V3(bx + leanX * 0.17 + rng.range(-0.14, 0.14), this.groundY + cfg.trunkH * 0.36, bz + leanZ * 0.12 + rng.range(-0.08, 0.08)),
      V3(bx + leanX * 0.42 + rng.range(-0.12, 0.12) * twist, this.groundY + cfg.trunkH * 0.61, bz + leanZ * 0.4 + rng.range(-0.1, 0.1)),
      V3(bx + leanX * 0.7 + rng.range(-0.12, 0.12), this.groundY + cfg.trunkH * 0.82, bz + leanZ * 0.68 + rng.range(-0.08, 0.08)),
      V3(bx + leanX + rng.range(-0.07, 0.07), topY, bz + leanZ + rng.range(-0.05, 0.05)),
    ];
    this.trunkCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.trunkStartRadius = r;
    this.trunkTopY = topY;
    const trunkGeo = taperedTube(pts, r * 1.16, r * 0.32, 9, 2.6);
    this.branchGeos.push(trunkGeo);
    this.trunk = {
      curve: this.trunkCurve,
      points: pts,
      r0: r * 1.16,
      r1: r * 0.32,
      level: 0,
      start: pts[0],
      end: pts[pts.length - 1],
      children: 0,
    };
    this.branches.push(this.trunk);

    // buttress roots, half hidden by the tree grate
    const rootCount = 4;
    for (let i = 0; i < rootCount; i++) {
      const a = (i / rootCount) * Math.PI * 2 + rng.range(-0.45, 0.45);
      const len = rng.range(0.35, 0.8);
      const start = V3(bx + Math.cos(a) * r * 0.35, this.groundY + rng.range(0.16, 0.42), bz + Math.sin(a) * r * 0.35);
      const end = V3(bx + Math.cos(a) * len, this.groundY - 0.11, bz + Math.sin(a) * len);
      const mid = start.clone().lerp(end, 0.55);
      mid.y += rng.range(0.03, 0.15);
      this.branchGeos.push(
        taperedTube([start, mid, end], r * rng.range(0.42, 0.62), 0.018, 5, 0.8),
      );
    }

    // low, graceful fork close to the crown
    const primaries = cfg.primaryCount;
    const startFractions = [];
    for (let i = 0; i < primaries; i++) {
      startFractions.push(clamp(0.34 + (i / Math.max(1, primaries - 1)) * 0.59 + rng.range(-0.08, 0.08), 0.3, 0.98));
    }
    rng.shuffle(startFractions);
    startFractions[0] = 0.96;
    if (primaries > 4) startFractions[1] = 0.81;

    this.primaries = [];
    for (let i = 0; i < primaries; i++) {
      const t = startFractions[i];
      const start = this.trunkCurve.getPoint(t);
      // spread endpoints around the canopy, with a gentle inward lean
      const angle = (i / primaries) * Math.PI * 2 + rng.range(-0.42, 0.42);
      const radial = rng.range(0.58, 0.98);
      const target = this.C.clone().add(
        V3(
          Math.cos(angle) * this.R.x * radial,
          rng.range(-0.56, 0.62) * this.R.y,
          Math.sin(angle) * this.R.z * radial,
        ),
      );
      target.x += cfg.bias[0] * this.R.x * 0.22;
      target.z += cfg.bias[1] * this.R.z * 0.16;
      this.clampToCanopy(target, 0.98);

      const startRadius = lerp(this.trunkStartRadius * 0.95, this.trunkStartRadius * 0.42, t);
      const r0 = startRadius * rng.range(0.6, 0.83);
      const path = curveThrough(start, target, rng.range(0.5, 1.5), rng.range(0.22, 0.65), rng);
      const branch = this.addBranch(path, r0, rng.range(0.055, 0.095), 1, { parent: this.trunk });
      this.trunk.children++;
      this.primaries.push(branch);
      this.growChildren(branch, 2);
    }

    // A secondary leader lifts out low on the trunk on roughly half the
    // trees, so the silhouettes do not all read as one pole supporting a
    // ball of flowers.
    if (rng.chance(0.72)) {
      const forkT = rng.range(0.16, 0.32);
      const start = this.trunkCurve.getPoint(forkT);
      const angle = rng.range(0, Math.PI * 2);
      const target = this.C.clone().add(
        V3(
          Math.cos(angle) * this.R.x * rng.range(0.45, 0.9),
          -this.R.y * rng.range(0.2, 0.62),
          Math.sin(angle) * this.R.z * rng.range(0.4, 0.85),
        ),
      );
      this.clampToCanopy(target, 0.98);
      const r0 = lerp(this.trunkStartRadius * 0.9, this.trunkStartRadius * 0.5, forkT) * 0.62;
      const path = curveThrough(start, target, rng.range(1.0, 2.0), rng.range(0.35, 0.85), rng);
      const leader = this.addBranch(path, r0, 0.055, 1, { parent: this.trunk });
      this.growChildren(leader, 2);
    }

    // a few larger, lower limbs add character and keep the crown from
    // reading as a single umbrella
    const lowCount = primaries > 7 ? 3 : 2;
    for (let i = 0; i < lowCount; i++) {
      const t = rng.range(0.3, 0.58);
      const start = this.trunkCurve.getPoint(t);
      const angle = rng.range(0, Math.PI * 2);
      const target = this.C.clone().add(
        V3(
          Math.cos(angle) * this.R.x * rng.range(0.7, 1.04),
          -this.R.y * rng.range(0.25, 0.82),
          Math.sin(angle) * this.R.z * rng.range(0.62, 1.0),
        ),
      );
      this.clampToCanopy(target, 1.0);
      const r0 = lerp(this.trunkStartRadius * 0.9, this.trunkStartRadius * 0.45, t) * 0.55;
      const path = curveThrough(start, target, rng.range(0.55, 1.5), rng.range(0.3, 0.7), rng);
      const branch = this.addBranch(path, r0, 0.04, 1, { parent: this.trunk });
      this.growChildren(branch, 2);
    }

    // broad, reaching limbs toward the middle of the little street
    const reachCount = 3;
    for (let i = 0; i < reachCount; i++) {
      const t = rng.range(0.55, 0.93);
      const start = this.trunkCurve.getPoint(t);
      const direction = Math.sign(-cfg.base[0] || 1);
      const target = this.C.clone().add(
        V3(
          direction * this.R.x * rng.range(0.78, 1.16),
          rng.range(-0.38, 0.38) * this.R.y,
          rng.range(-0.5, 0.45) * this.R.z,
        ),
      );
      this.clampToCanopy(target, 1.055);
      const r0 = this.trunkStartRadius * rng.range(0.23, 0.34);
      const path = curveThrough(start, target, rng.range(0.6, 1.3), rng.range(0.28, 0.58), rng);
      const branch = this.addBranch(path, r0, 0.03, 1, { parent: this.trunk });
      this.growChildren(branch, 2);
    }

    // a few larger sprays also sit directly on the main limbs
    for (const primary of this.primaries) {
      this.addFlowersAlong(primary, 2, { sparse: true });
    }

    // untamed twigs at the edge of the crown
    const strayCount = 12;
    for (let s = 0; s < strayCount; s++) {
      const source = rng.pick(this.branches.filter((b) => b.level >= 2 && b.level <= 3));
      if (!source) break;
      const t = rng.range(0.55, 1);
      const start = source.curve.getPoint(t);
      const tangent = source.curve.getTangent(t).normalize();
      const dir = tangent.clone().multiplyScalar(0.5).add(
        V3(rng.range(-0.85, 0.85), rng.range(0.02, 0.5), rng.range(-0.85, 0.85)),
      ).normalize();
      const target = this.clampToCanopy(
        start.clone().addScaledVector(dir, rng.range(0.6, 1.35)),
        1.018,
      );
      const path = curveThrough(start, target, rng.range(-0.25, 0.45), rng.range(0.12, 0.4), rng);
      const branch = this.addBranch(path, rng.range(0.018, 0.032), 0.007, 5, { parent: source });
      const placed = this.addFlowersAlong(branch, 5, { small: true, sparse: true });
      if (rng.chance(0.65)) {
        const leafQ = new THREE.Quaternion().setFromEuler(
          new THREE.Euler(rng.range(-0.8, 0.8), rng.range(0, 6.28), rng.range(-0.8, 0.8)),
        );
        this.leaves.push({
          position: target.clone(),
          quaternion: leafQ,
          scale: rng.range(0.6, 0.95),
          color: new THREE.Color(rng.pick(['#aab7a1', '#c0cbb1', '#96a48b'])),
        });
      }
      if (!placed) {
        // never leave a long naked antenna sticking up above the crown
        this.addFlowersAlong(branch, 5, { small: true, sparse: true, force: true });
      }
    }

    // loose, drooping tendrils at the underside of the crown. They are
    // thin enough to disappear among the blossoms and keep the canopy
    // from looking like a solid canopy cut from paper.
    const droopCount = 10;
    for (let s = 0; s < droopCount; s++) {
      const source = rng.pick(this.branches.filter((b) => b.level >= 2 && b.level <= 4));
      if (!source) break;
      const t = rng.range(0.45, 0.96);
      const start = source.curve.getPoint(t);
      const down = V3(rng.range(-0.35, 0.35), rng.range(-0.85, -0.45), rng.range(-0.35, 0.45)).normalize();
      const len = rng.range(0.45, 1.45);
      const end = start.clone().addScaledVector(down, len);
      end.y = Math.max(LAYOUT.SIDEWALK.y + 4.18, end.y);
      end.x = clamp(end.x, -13.2, 13.2);
      end.z = clamp(end.z, -6.8, 1.8);
      const mid = start.clone().lerp(end, 0.55);
      mid.x += rng.range(-0.12, 0.12);
      mid.z += rng.range(-0.12, 0.12);
      const branch = this.addBranch([start, mid, end], rng.range(0.012, 0.02), 0.005, 5, { parent: source });
      const endTangent = new THREE.Vector3(down.x, down.y * 0.4 + rng.range(-0.1, 0.15), down.z).normalize();
      this.addFlowersAlong(branch, 5, { small: true, sparse: true });
      if (rng.chance(0.45)) {
        this.flowers.push({
          position: end.clone(),
          quaternion: new THREE.Quaternion().setFromUnitVectors(
            UP,
            new THREE.Vector3(rng.range(-0.4, 0.4), rng.range(-0.6, -0.15), rng.range(0.2, 0.8)).normalize(),
          ),
          scale: rng.range(0.58, 0.82),
          color: new THREE.Color(rng.pick(TREE_PALETTES[this.paletteIndex])).offsetHSL(
            cfg.hueShift,
            0,
            rng.range(-0.03, 0.02),
          ),
        });
      }
    }

    // Airy sprays at the rim of the crown. These extend just beyond the
    // ellipsoid so each tree's silhouette keeps breaking into loose,
    // half-lit clusters instead of ending in a smooth balloon.
    const edgeCandidates = this.branches.filter((b) => b.level >= 3 && b.level <= 4);
    const sprayCount = 14;
    for (let s = 0; s < sprayCount; s++) {
      const source = rng.pick(edgeCandidates);
      if (!source) break;
      const t = rng.range(0.7, 1);
      const start = source.curve.getPoint(t);
      const radial = start.clone().sub(this.C);
      radial.y *= 0.55;
      if (radial.lengthSq() < 0.1) radial.set(rng.range(-1, 1), 0.2, rng.range(-1, 1));
      radial.normalize();
      const droop = rng.chance(0.26) ? rng.range(-0.6, -0.15) : rng.range(0.05, 0.6);
      const dir = radial.clone().multiplyScalar(rng.range(0.55, 1)).add(
        V3(rng.range(-0.28, 0.28), droop, rng.range(-0.4, 0.32)),
      ).normalize();
      const end = start.clone().addScaledVector(dir, rng.range(0.45, 1.35));
      end.x = clamp(end.x, -13.4, 13.4);
      end.z = clamp(end.z, -7.0, 2.3);
      end.y = Math.max(LAYOUT.SIDEWALK.y + 4.55, end.y);
      const path = curveThrough(start, end, rng.range(-0.3, 0.38), rng.range(0.08, 0.3), rng);
      const branch = this.addBranch(path, rng.range(0.012, 0.022), 0.0045, 5, { parent: source });
      if (rng.chance(0.68)) {
        const count = makeFlowerCluster(this, end, dir, 5, {
          small: true,
          edge: true,
          force: true,
        });
        if (rng.chance(0.55)) {
          const second = end.clone().addScaledVector(dir, -rng.range(0.16, 0.45)).add(
            V3(rng.range(-0.2, 0.2), rng.range(-0.15, 0.1), rng.range(-0.2, 0.2)),
          );
          makeFlowerCluster(this, second, dir, 5, {
            small: true,
            edge: true,
            force: true,
          });
        }
      } else if (rng.chance(0.6)) {
        this.leaves.push({
          position: end.clone(),
          quaternion: new THREE.Quaternion().setFromEuler(
            new THREE.Euler(rng.range(-0.8, 0.8), rng.range(0, 6.28), rng.range(-0.8, 0.8)),
          ),
          scale: rng.range(0.6, 1.05),
          color: new THREE.Color(rng.pick(['#aab7a1', '#c0cbb1', '#96a48b'])),
        });
      }
    }

    // hit regions for the raycaster, kept above the bus and shelter
    const mainR = Math.max(this.R.x, this.R.z) * 0.86;
    this.hitSpheres.push(
      new THREE.Sphere(this.C.clone(), mainR),
      new THREE.Sphere(this.C.clone().add(V3(-this.R.x * 0.46, -this.R.y * 0.18, 0.18)), this.R.x * 0.54),
      new THREE.Sphere(this.C.clone().add(V3(this.R.x * 0.44, -this.R.y * 0.1, -0.2)), this.R.x * 0.52),
      new THREE.Sphere(this.C.clone().add(V3(0, this.R.y * 0.36, 0.12)), this.R.x * 0.5),
    );
  }

  growChildren(parent, level) {
    if (level > 5) return;
    const rng = this.rng;
    if (this.branches.length > 520) return;

    // A mature jacaranda does not end in a handful of thick Ys: the
    // outer crown is carried by many fine, crooked twigs. The extra
    // levels here are deliberately irregular so the flower mass keeps
    // breaking into small, airy sprays at its edges.
    const childCount =
      level === 2
        ? rng.int(2, 3)
        : level === 3
          ? rng.int(1, 2)
          : level === 4
            ? rng.int(1, 2)
            : 1;
    const ts = [];
    for (let c = 0; c < childCount; c++) {
      ts.push(clamp(rng.range(0.26, 0.82) + c * 0.16, 0.2, 0.94));
    }
    ts.sort((a, b) => a - b);

    for (let c = 0; c < childCount; c++) {
      const t = ts[c];
      const start = parent.curve.getPoint(t);
      const tangent = parent.curve.getTangent(t).normalize();
      const parentRadius = lerp(parent.r0, parent.r1, t);
      const r0 = Math.max(0.009, parentRadius * rng.range(0.43, 0.63));
      const outward = new THREE.Vector3(
        start.x - this.trunkCurve.getPoint(0.72).x,
        0,
        start.z - this.trunkCurve.getPoint(0.72).z,
      );
      if (outward.lengthSq() < 0.01) outward.set(rng.range(-1, 1), 0, rng.range(-1, 1));
      outward.normalize();

      let dir = tangent.clone().multiplyScalar(rng.range(0.3, 0.62))
        .add(outward.multiplyScalar(rng.range(0.2, 0.65)))
        .add(V3(
          rng.range(-0.65, 0.65),
          level >= 4 ? rng.range(-0.06, 0.55) : rng.range(0.12, 0.7),
          rng.range(-0.65, 0.65),
        ));
      // outer twigs occasionally turn down under the weight of the blooms
      if (level >= 4 && rng.chance(0.2)) dir.y -= rng.range(0.12, 0.32);
      dir.normalize();

      const len =
        level === 2
          ? rng.range(1.2, 2.55)
          : level === 3
            ? rng.range(0.68, 1.45)
            : level === 4
              ? rng.range(0.38, 0.9)
              : rng.range(0.18, 0.5);
      const target = this.clampToCanopy(
        start.clone().addScaledVector(dir, len),
        level === 2 ? 1.02 : 1.055,
      );
      let path = curveThrough(
        start,
        target,
        rng.range(level === 2 ? 0.08 : -0.26, 0.5),
        rng.range(0.1, 0.36),
        rng,
      );
      // a small kink in the middle keeps fine branches from reading as
      // clean arcs; it is much more pronounced on the outer twigs
      if (level >= 3 && rng.chance(0.64)) {
        const mid = path[1].clone().lerp(path[2], 0.5);
        mid.x += rng.range(-0.3, 0.3);
        mid.y += rng.range(-0.16, 0.2);
        mid.z += rng.range(-0.3, 0.3);
        path.splice(2, 0, mid);
      }
      const branch = this.addBranch(
        path,
        r0,
        Math.max(0.0055, r0 * rng.range(0.28, 0.5)),
        level,
        { parent },
      );
      parent.children++;
      if (level >= 2) {
        this.addFlowersAlong(branch, level);
      }
      if (level < 5) {
        this.growChildren(branch, level + 1);
      }
    }
  }

  addFlowersAlong(branch, level, opts = {}) {
    const rng = this.rng;
    const targetCount = opts.sparse
      ? rng.int(1, 2)
      : level <= 2
        ? 1
        : level === 3
          ? rng.int(1, 2)
          : rng.int(1, 2);
    let placed = 0;
    for (let i = 0; i < targetCount; i++) {
      const t = clamp(
        rng.range(opts.sparse ? 0.6 : 0.36, 1) + (i === targetCount - 1 ? 0.05 : 0),
        0.22,
        1,
      );
      const center = branch.curve.getPoint(t);
      const tangentAt = branch.curve.getTangent(t).normalize();
      const edge = Math.hypot(
        (center.x - this.C.x) / this.R.x,
        (center.z - this.C.z) / this.R.z,
      ) > 0.74;
      placed += makeFlowerCluster(this, center, tangentAt, level, {
        small: level >= 5 || opts.small,
        edge,
        force: opts.sparse && i === 0,
      });
      // a single blossom on a little lateral twig, away from the main spray
      if (rng.chance(0.3)) {
        const side = new THREE.Vector3(tangentAt.z, 0, -tangentAt.x).normalize();
        const p = center.clone().addScaledVector(side, rng.range(-0.32, 0.32)).add(
          V3(rng.range(-0.1, 0.1), rng.range(-0.2, 0.14), rng.range(-0.1, 0.1)),
        );
        const face = new THREE.Vector3(rng.range(-0.5, 0.5), rng.range(-0.3, 0.55), rng.range(0.1, 1)).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
        q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, 6.28)));
        this.flowers.push({
          position: p,
          quaternion: q,
          scale: rng.range(0.55, 0.84),
          color: new THREE.Color(rng.pick(TREE_PALETTES[this.paletteIndex])).offsetHSL(
            this.cfg.hueShift,
            0,
            rng.range(-0.04, 0.01),
          ),
        });
      }
    }
    // allow blossom to collect at the very end of terminal twigs
    if (level >= 3 && rng.chance(0.27)) {
      const end = branch.curve.getPoint(1);
      const tangentEnd = branch.curve.getTangent(0.97).normalize();
      placed += makeFlowerCluster(this, end, tangentEnd, level, {
        small: true,
        edge: true,
        force: true,
      });
    }
    return placed;
  }

  build() {
    if (!this.branchGeos.length) return null;
    const trunkGeo = mergeGeometries(this.branchGeos, false);
    this.branchGeos.forEach((g) => g.dispose());
    return {
      branchGeometry: trunkGeo,
      flowers: this.flowers,
      leaves: this.leaves,
      hitSpheres: this.hitSpheres,
      clusterPoints: this.clusterPoints,
      clusterCount: this.clusterCount,
      base: this.cfg.base,
      canopy: { center: this.C, radius: this.R },
    };
  }
}

/* ------------------------------------------------------------------ */
/* Tree grates & floor scatter                                         */
/* ------------------------------------------------------------------ */

function addBoxToParts(parts, w, h, d, x, y, z, ry = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromAxisAngle(UP, ry),
    new THREE.Vector3(1, 1, 1),
  );
  geo.applyMatrix4(m);
  parts.push(geo);
}

function createTreeGrates(treeBases, mats) {
  const group = new THREE.Group();
  const parts = [];
  const y = LAYOUT.SIDEWALK.y + 0.018;
  for (const base of treeBases) {
    const [bx, bz] = base;
    const size = 1.28;
    const bw = 0.055;
    // outer square frame
    addBoxToParts(parts, size, 0.035, bw, bx, y, bz - size / 2 + bw / 2);
    addBoxToParts(parts, size, 0.035, bw, bx, y, bz + size / 2 - bw / 2);
    addBoxToParts(parts, bw, 0.035, size - bw * 2, bx - size / 2 + bw / 2, y, bz);
    addBoxToParts(parts, bw, 0.035, size - bw * 2, bx + size / 2 - bw / 2, y, bz);
    // radial bars around the trunk
    const spokes = 14;
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI * 2;
      const r = (0.34 + 0.6) / 2;
      addBoxToParts(parts, 0.05, 0.022, 0.58, bx + Math.cos(a) * r, y - 0.005, bz + Math.sin(a) * r, -a + Math.PI / 2);
    }
    // inner and outer rings
    for (const r of [0.35, 0.62]) {
      const geo = new THREE.TorusGeometry(r, 0.018, 4, 30);
      geo.rotateX(-Math.PI / 2);
      geo.translate(bx, y, bz);
      parts.push(geo);
    }
    // four small corner studs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const stud = new THREE.CylinderGeometry(0.045, 0.05, 0.03, 8);
        stud.translate(bx + sx * (size / 2 - 0.09), y + 0.015, bz + sz * (size / 2 - 0.09));
        parts.push(stud);
      }
    }
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  const mesh = new THREE.Mesh(merged, mats.bronze);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);

  // dark soil just inside each grate
  for (const [bx, bz] of treeBases) {
    const soil = new THREE.Mesh(new THREE.CircleGeometry(0.33, 20), mats.soil);
    soil.rotation.x = -Math.PI / 2;
    soil.position.set(bx, LAYOUT.SIDEWALK.y + 0.012, bz);
    group.add(soil);
  }
  return group;
}

function createFallenFlowers(mats, botany, treeData, roofBounds) {
  const rng = createRNG(76042);
  const group = new THREE.Group();
  const flowers = [];
  const petals = [];
  const palette = ['#a683b8', '#9774ac', '#b491c4', '#8f719f', '#bd9cc6', '#c3a3b9', '#846b9c'];

  const inBus = (x, z) => x > 0.05 && x < 10.4 && z > 2.7 && z < 6.25;
  const inShelterFootprint = (x, z) => x > -8.2 && x < -2.5 && z > -2.0 && z < 1.2;
  const sidewalkY = LAYOUT.SIDEWALK.y + 0.014;
  const roadY = LAYOUT.ROAD.y + 0.014;
  const ground = (x, z) => {
    if (z < LAYOUT.SIDEWALK.z1 && z > LAYOUT.SIDEWALK.z0) return sidewalkY;
    if (z > LAYOUT.ROAD.z0 && z < LAYOUT.ROAD.z1) return roadY;
    return null;
  };

  const addFlower = (x, y, z, scale, flatQ = null, colorBias = 0) => {
    const color = new THREE.Color(palette[rng.int(0, palette.length - 1)]);
    color.offsetHSL(rng.range(-0.01, 0.01), rng.range(-0.04, 0.03), rng.range(-0.055, 0.02) - colorBias);
    const q = flatQ || new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rng.range(-0.16, 0.16), rng.range(0, Math.PI * 2), rng.range(-0.16, 0.16)),
    );
    flowers.push({ position: V3(x, y, z), quaternion: q, scale, color });
  };

  const addPetal = (x, y, z, scale) => {
    const color = new THREE.Color(palette[rng.int(0, palette.length - 1)]);
    color.offsetHSL(rng.range(-0.02, 0.02), rng.range(-0.05, 0.02), rng.range(-0.03, 0.045));
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(rng.range(-0.14, 0.14), rng.range(0, Math.PI * 2), rng.range(-0.14, 0.14)),
    );
    petals.push({ position: V3(x, y, z), quaternion: q, scale, color });
  };

  // under the trees, with a dense little drift around each trunk
  for (const tree of treeData) {
    const [bx, bz] = tree.base;
    const n = rng.int(32, 56);
    for (let i = 0; i < n; i++) {
      const r = Math.pow(rng.next(), 0.56) * rng.range(1.1, 4.2);
      const a = rng.range(0, Math.PI * 2);
      const x = bx + Math.cos(a) * r;
      const z = bz + Math.sin(a) * r * 0.72;
      if (inBus(x, z)) continue;
      if (inShelterFootprint(x, z) && rng.chance(0.55)) continue;
      const y = ground(x, z);
      if (y === null) continue;
      const nearTrunk = Math.hypot(x - bx, z - bz);
      addFlower(x, y + (nearTrunk < 0.66 ? 0.032 : 0), z, rng.range(0.48, 0.88), null, 0.015);
      if (rng.chance(0.36)) addPetal(x + rng.range(-0.18, 0.18), y + 0.012, z + rng.range(-0.14, 0.14), rng.range(0.45, 0.8));
    }
    // a few fallen flowers directly on the metal grate
    for (let i = 0; i < 5; i++) {
      const a = rng.range(0, Math.PI * 2);
      const rr = rng.range(0.38, 0.58);
      const x = bx + Math.cos(a) * rr;
      const z = bz + Math.sin(a) * rr;
      addFlower(x, LAYOUT.SIDEWALK.y + 0.054, z, rng.range(0.5, 0.8));
    }
  }

  // pavement drift, occasionally caught along a tile joint
  for (let i = 0; i < 128; i++) {
    let x = rng.range(-12.5, 12.5);
    let z = rng.range(-6.8, 1.1);
    if (rng.chance(0.3)) {
      z = Math.round(z / 0.58) * 0.58;
    }
    if (inBus(x, z)) continue;
    const y = ground(x, z);
    if (y === null) continue;
    addFlower(x, y, z, rng.range(0.44, 0.8), null, 0.02);
    if (rng.chance(0.64)) addPetal(x + rng.range(-0.4, 0.4), y + 0.01, z + rng.range(-0.3, 0.3), rng.range(0.35, 0.7));
  }

  // along the kerb and gutter, with a dense drift where the shelter's
  // canopy reaches the street
  for (let i = 0; i < 64; i++) {
    const x = rng.range(-12.3, 12.3);
    const z = rng.chance(0.52) ? rng.range(1.08, 1.72) : rng.range(1.78, 2.35);
    if (inBus(x, z)) continue;
    const y = z < 1.55 ? LAYOUT.SIDEWALK.y + 0.075 : LAYOUT.ROAD.y + 0.013;
    addFlower(x, y, z, rng.range(0.42, 0.75));
    addPetal(x + rng.range(-0.25, 0.25), y + 0.006, z + rng.range(-0.2, 0.2), rng.range(0.3, 0.65));
  }
  for (let i = 0; i < 34; i++) {
    const x = rng.range(-9.5, -2.2);
    const z = rng.chance(0.6) ? rng.range(1.55, 2.8) : rng.range(2.8, 4.2);
    if (inBus(x, z)) continue;
    const y = z < 1.55 ? LAYOUT.SIDEWALK.y + 0.075 : LAYOUT.ROAD.y + 0.014;
    addFlower(x, y, z, rng.range(0.4, 0.72), null, 0.01);
    addPetal(x + rng.range(-0.38, 0.38), y + 0.006, z + rng.range(-0.3, 0.3), rng.range(0.32, 0.62));
  }

  // a handful on the road / between parking marks
  for (let i = 0; i < 46; i++) {
    const x = rng.range(-8.5, 12.6);
    const z = rng.range(1.8, 6.9);
    if (inBus(x, z) || inShelterFootprint(x, z)) continue;
    addFlower(x, LAYOUT.ROAD.y + 0.014, z, rng.range(0.42, 0.78));
    if (rng.chance(0.45)) addPetal(x + rng.range(-0.32, 0.32), LAYOUT.ROAD.y + 0.02, z + rng.range(-0.25, 0.25), rng.range(0.36, 0.65));
  }

  // fallen confetti on the shelter roof
  if (roofBounds) {
    for (let i = 0; i < 23; i++) {
      const x = rng.range(roofBounds.minX + 0.25, roofBounds.maxX - 0.25);
      const z = rng.range(roofBounds.minZ + 0.18, roofBounds.maxZ - 0.18);
      addFlower(x, roofBounds.y + rng.range(0.002, 0.014), z, rng.range(0.4, 0.75));
    }
    for (let i = 0; i < 42; i++) {
      const x = rng.range(roofBounds.minX + 0.1, roofBounds.maxX - 0.1);
      const z = rng.range(roofBounds.minZ + 0.1, roofBounds.maxZ - 0.1);
      addPetal(x, roofBounds.y + 0.018, z, rng.range(0.32, 0.6));
    }
  }

  const flowerMesh = buildInstancedMesh(botany.flower, mats.flower, flowers, {
    shadow: false,
    receive: true,
  });
  flowerMesh.frustumCulled = false;
  group.add(flowerMesh);
  const petalMesh = buildInstancedMesh(botany.petal, mats.petal, petals, {
    shadow: false,
    receive: true,
  });
  petalMesh.frustumCulled = false;
  group.add(petalMesh);
  return group;
}

/* ------------------------------------------------------------------ */
/* Public builder                                                      */
/* ------------------------------------------------------------------ */

export function createTrees(renderer, tex, mats, options = {}) {
  const botany = getBotanicalGeometries();
  const root = new THREE.Group();
  root.name = 'jacaranda-trees';

  const treeResults = [];
  const allFlowers = [];
  const allLeaves = [];
  const hitSpheres = [];
  const clusterPoints = [];
  const treeBases = [];

  for (let i = 0; i < TREE_CONFIGS.length; i++) {
    const cfg = TREE_CONFIGS[i];
    const builder = new TreeBuilder(cfg, i);
    const result = builder.build();
    if (!result) continue;
    treeResults.push(result);
    treeBases.push([cfg.base[0], cfg.base[1]]);
    allFlowers.push(...result.flowers);
    allLeaves.push(...result.leaves);
    hitSpheres.push(...result.hitSpheres);
    clusterPoints.push(...result.clusterPoints);
  }

  // one shared draw call for every blossom; one for every leaf
  const branchGroup = new THREE.Group();
  for (const tree of treeResults) {
    const mesh = new THREE.Mesh(tree.branchGeometry, mats.bark);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    branchGroup.add(mesh);
  }
  root.add(branchGroup);

  // Shadow-only canopy volumetrics. These are invisible in the colour
  // pass but live in the cached shadow map, giving the pavement the
  // broken, dappled shade of a real flowering canopy without rendering
  // another several thousand shadow-casting blossom instances.
  const shadowBlobGeometry = new THREE.IcosahedronGeometry(1, 1);
  const blobParts = [];
  const blobRng = createRNG(91427);
  for (const tree of treeResults) {
    const candidates = tree.clusterPoints.filter((p) => p.y > 5.1);
    if (!candidates.length) continue;
    const count = 24;
    for (let i = 0; i < count; i++) {
      const c = candidates[blobRng.int(0, candidates.length - 1)];
      const g = shadowBlobGeometry.clone();
      const sx = blobRng.range(0.42, 0.95);
      const sy = blobRng.range(0.3, 0.65);
      const sz = blobRng.range(0.4, 0.92);
      const m = new THREE.Matrix4().compose(
        new THREE.Vector3(
          c.x + blobRng.range(-0.6, 0.6),
          c.y + blobRng.range(-0.28, 0.38),
          c.z + blobRng.range(-0.5, 0.5),
        ),
        new THREE.Quaternion().setFromEuler(
          new THREE.Euler(
            blobRng.range(-0.35, 0.35),
            blobRng.range(0, Math.PI * 2),
            blobRng.range(-0.35, 0.35),
          ),
        ),
        new THREE.Vector3(sx, sy, sz),
      );
      g.applyMatrix4(m);
      blobParts.push(g);
    }
  }
  shadowBlobGeometry.dispose();
  if (blobParts.length) {
    const mergedBlobs = mergeGeometries(blobParts, false);
    blobParts.forEach((g) => g.dispose());
    const shadowOnly = new THREE.Mesh(
      mergedBlobs,
      new THREE.MeshBasicMaterial({
        colorWrite: false,
        depthWrite: false,
        transparent: false,
      }),
    );
    shadowOnly.castShadow = true;
    shadowOnly.receiveShadow = false;
    shadowOnly.frustumCulled = false;
    shadowOnly.renderOrder = -20;
    root.add(shadowOnly);
  }

  const flowerMesh = buildInstancedMesh(botany.flower, mats.flower, allFlowers, {
    shadow: false,
    receive: false,
  });
  flowerMesh.frustumCulled = false;
  flowerMesh.name = 'all-jacaranda-blossoms';
  root.add(flowerMesh);

  const leafMesh = buildInstancedMesh(botany.canopyLeaf, mats.leaf, allLeaves, {
    shadow: false,
    receive: false,
  });
  leafMesh.frustumCulled = false;
  root.add(leafMesh);

  root.add(createTreeGrates(treeBases, mats));

  const fallen = createFallenFlowers(mats, botany, treeResults, options.roofBounds);
  root.add(fallen);

  // soft, dappled contact shade under the trees; helps the street feel shaded
  if (tex.dapple) {
    const shadeMat = new THREE.MeshBasicMaterial({
      map: tex.dapple,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      color: 0x6c566f,
      side: THREE.DoubleSide,
    });
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(25.2, 11.6), shadeMat);
    shade.rotation.x = -Math.PI / 2;
    shade.position.set(0, LAYOUT.SIDEWALK.y + 0.024, -1.7);
    shade.renderOrder = 0;
    root.add(shade);
    root.userData.shade = shade;
  }

  return {
    group: root,
    treeResults,
    flowerMesh,
    leafMesh,
    hitSpheres,
    clusterPoints,
    treeBases,
    flowerCount: allFlowers.length,
    leafCount: allLeaves.length,
    canopyCenters: treeResults.map((t) => ({
      center: t.canopy.center.clone(),
      radius: t.canopy.radius.clone(),
    })),
  };
}
