import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LAYOUT } from './layout.js';
import { createRNG, makeCanvas, canvasTexture } from './util.js';
import {
  getBotanicalGeometries,
  buildInstancedMesh,
} from './botanical.js';

const UP = new THREE.Vector3(0, 1, 0);
const L = LAYOUT.BUS.length;
const W = LAYOUT.BUS.width;

function rb(w, h, d, radius = 0.1, seg = 3) {
  return new RoundedBoxGeometry(w, h, d, seg, radius);
}

function addMesh(group, geo, mat, x = 0, y = 0, z = 0, opts = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (opts.rot) m.rotation.set(...opts.rot);
  m.castShadow = opts.cast ?? false;
  m.receiveShadow = opts.receive ?? false;
  if (opts.renderOrder !== undefined) m.renderOrder = opts.renderOrder;
  group.add(m);
  return m;
}

function makeGlassReflectionTexture(renderer) {
  const c = makeCanvas(512, 512);
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 512);
  const rng = createRNG(8821);
  // broad, quiet diagonal reflections
  const bands = [
    [0.08, 0.28, 0.32, 0.18],
    [0.38, 0.56, 0.2, 0.1],
    [0.66, 0.9, 0.1, 0.13],
  ];
  for (const [a, b, alpha, soft] of bands) {
    const g = ctx.createLinearGradient(0, 512 * a, 512, 512 * b);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.32, `rgba(248,253,255,${alpha})`);
    g.addColorStop(0.5, `rgba(255,255,255,${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-50, 512 * a + 120);
    ctx.lineTo(430, 512 * a - 30);
    ctx.lineTo(590, 512 * b + 80);
    ctx.lineTo(60, 512 * b + 230);
    ctx.closePath();
    ctx.fill();
  }
  // a few tiny sparkles in the glass
  for (let i = 0; i < 22; i++) {
    ctx.fillStyle = `rgba(255,255,255,${rng.range(0.03, 0.12)})`;
    ctx.fillRect(rng.range(0, 512), rng.range(0, 512), rng.range(2, 22), 1);
  }
  return canvasTexture(c, renderer, { srgb: false });
}

function makeBusShadeTexture(renderer) {
  const c = makeCanvas(64, 512);
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, 'rgba(24,18,30,0)');
  g.addColorStop(0.3, 'rgba(24,18,30,0.015)');
  g.addColorStop(0.68, 'rgba(24,18,30,0.09)');
  g.addColorStop(0.9, 'rgba(24,18,30,0.22)');
  g.addColorStop(1, 'rgba(24,18,30,0.34)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 512);
  return canvasTexture(c, renderer, { srgb: false });
}

function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

function roundedFrameGeometry(w, h, r, t) {
  const outer = roundedRectShape(w, h, r);
  const innerW = w - t * 2;
  const innerH = h - t * 2;
  const inner = roundedRectShape(innerW, innerH, Math.max(0.01, r - t));
  const pts = inner.getPoints(16);
  const hole = new THREE.Path();
  hole.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) hole.lineTo(pts[i].x, pts[i].y);
  hole.closePath();
  outer.holes.push(hole);
  return new THREE.ShapeGeometry(outer, 6);
}

function createWheelMesh(mats) {
  const g = new THREE.Group();
  const radius = 0.56;
  const width = 0.31;
  const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 30, 1), mats.tyre);
  tire.rotation.x = Math.PI / 2;
  tire.castShadow = true;
  tire.receiveShadow = true;
  g.add(tire);

  // subtle shoulder rings on the rubber
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Mesh(
      new THREE.TorusGeometry(radius - 0.035, 0.027, 5, 30),
      mats.tyreSide,
    );
    shoulder.position.z = s * (width / 2 + 0.003);
    shoulder.castShadow = true;
    g.add(shoulder);
  }

  // metal rim
  for (const s of [-1, 1]) {
    const facing = s > 0 ? 1 : -1;
    const hub = new THREE.Mesh(
      new THREE.CylinderGeometry(0.255, 0.255, 0.025, 24),
      mats.hub,
    );
    hub.rotation.x = Math.PI / 2;
    hub.position.z = facing * (width / 2 + 0.013);
    hub.castShadow = true;
    g.add(hub);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.255, 0.022, 5, 24), mats.chrome);
    ring.position.z = facing * (width / 2 + 0.028);
    g.add(ring);

    const centre = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.038, 14), mats.chrome);
    centre.rotation.x = Math.PI / 2;
    centre.position.z = facing * (width / 2 + 0.032);
    g.add(centre);

    // wheel nuts
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const nut = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.026, 6), mats.darkChrome);
      nut.rotation.x = Math.PI / 2;
      nut.position.set(Math.cos(a) * 0.155, Math.sin(a) * 0.155, facing * (width / 2 + 0.032));
      g.add(nut);
    }
  }

  return g;
}

function colorGeometry(geo, hex) {
  const c = new THREE.Color(hex);
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

function makeSeatGeometry(lower = true) {
  const parts = [];
  const palette = lower
    ? {
        frame: 0x372e34,
        shell: 0x4f3c46,
        cushion: 0x76535e,
        panel: 0x855f6a,
        piping: 0xd9c4ae,
        headrest: 0xcbb39b,
      }
    : {
        frame: 0x483629,
        shell: 0x74583f,
        cushion: 0xb1906b,
        panel: 0xc3a27b,
        piping: 0xecddc6,
        headrest: 0xdcc49f,
      };
  const width = lower ? 0.56 : 0.62;
  const depth = lower ? 0.47 : 0.52;
  const add = (geo, color, pos, rot = [0, 0, 0]) => {
    colorGeometry(geo, color);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(...pos),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)),
      new THREE.Vector3(1, 1, 1),
    );
    geo.applyMatrix4(m);
    parts.push(geo);
  };

  // slim floor pedestal and two metal supports
  add(rb(0.3, 0.026, 0.28, 0.018, 1), palette.frame, [0, 0.014, 0]);
  add(rb(0.11, 0.18, 0.1, 0.025, 1), palette.frame, [0.01, 0.11, 0]);
  add(rb(0.38, 0.035, width * 0.8, 0.015, 1), palette.frame, [0, 0.195, 0]);
  for (const z of [-width * 0.3, width * 0.3]) {
    add(rb(0.035, 0.15, 0.04, 0.012, 1), palette.frame, [-0.015, 0.105, z]);
  }

  // softly rounded seat cushion, wide across the bus and facing forward
  add(rb(depth, 0.13, width, 0.055, 3), palette.cushion, [0, 0.275, 0]);
  add(rb(0.032, 0.03, width - 0.035, 0.012, 1), palette.piping, [-depth / 2 + 0.018, 0.342, 0]);
  add(rb(0.045, 0.045, width - 0.035, 0.018, 1), palette.panel, [0.03, 0.274, 0]);

  // back: a dark shell with a lighter upholstered face and cream piping
  add(rb(0.105, 0.47, width - 0.01, 0.055, 3), palette.shell, [depth / 2 - 0.06, 0.48, 0], [0, 0, -0.11]);
  add(rb(0.055, 0.365, width - 0.13, 0.04, 2), palette.panel, [depth / 2 - 0.125, 0.47, 0], [0, 0, -0.11]);
  add(rb(0.062, 0.025, width - 0.07, 0.012, 1), palette.piping, [depth / 2 - 0.11, 0.688, 0], [0, 0, -0.1]);
  add(rb(0.04, 0.025, width - 0.14, 0.012, 1), palette.piping, [depth / 2 - 0.154, 0.26, 0], [0, 0, -0.1]);

  // headrest on two little posts
  for (const z of [-width * 0.22, width * 0.22]) {
    add(rb(0.024, 0.11, 0.028, 0.01, 1), palette.frame, [depth / 2 - 0.06, 0.72, z]);
  }
  const headWidth = width * (lower ? 0.62 : 0.66);
  add(rb(0.128, 0.155, headWidth, 0.045, 3), palette.headrest, [depth / 2 - 0.06, 0.80, 0], [0, 0, -0.04]);
  add(rb(0.03, 0.018, headWidth * 0.86, 0.008, 1), palette.piping, [depth / 2 - 0.122, 0.80, 0], [0, 0, -0.04]);

  if (!lower) {
    // open-deck sightseeing chairs get two fine armrests
    for (const z of [-width / 2 + 0.012, width / 2 - 0.012]) {
      add(rb(depth * 0.76, 0.045, 0.045, 0.016, 1), palette.frame, [0.005, 0.405, z]);
      add(rb(depth * 0.76, 0.012, 0.037, 0.006, 1), palette.piping, [0.005, 0.433, z]);
      add(rb(0.04, 0.18, 0.04, 0.012, 1), palette.frame, [depth / 2 - 0.08, 0.315, z]);
      add(rb(0.04, 0.14, 0.04, 0.012, 1), palette.frame, [-depth / 2 + 0.08, 0.295, z]);
    }
  }

  return mergeGeometries(parts, false);
}

function addRailCylinder(group, mat, a, b, radius) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, 6, 1);
  const m = new THREE.Mesh(geo, mat);
  m.position.copy(a).addScaledVector(dir, 0.5);
  m.quaternion.setFromUnitVectors(UP, dir.clone().normalize());
  m.castShadow = true;
  group.add(m);
  return m;
}

function makeBouquets(renderer, tex, mats, busGroup, botany) {
  const rng = createRNG(90511);
  const fList = [];
  const orchidList = [];
  const canopyLeafList = [];
  const orchidLeafList = [];
  const budList = [];
  const stemGeos = [];

  const specs = [
    {
      x: -3.58,
      scale: 1.06,
      drop: 1.02,
      flowers: 18,
      palette: ['#b48dca', '#9b76ba', '#cfa9dd', '#8969ad', '#bd98d5'],
      clubs: 3,
      orchids: [
        { drop: 1.32, outward: 0.22, lateral: -0.12, blue: false, blooms: 5 },
        { drop: 0.82, outward: 0.32, lateral: 0.18, blue: true, blooms: 4 },
      ],
      leaves: 4,
    },
    {
      x: -1.54,
      scale: 0.78,
      drop: 0.42,
      flowers: 10,
      palette: ['#c9a6d8', '#b68dca', '#d9b9e3', '#ad83c2'],
      clubs: 2,
      orchids: [{ drop: 0.76, outward: 0.21, lateral: 0.08, blue: false, blooms: 4 }],
      leaves: 2,
    },
    {
      x: 0.74,
      scale: 1.24,
      drop: 1.38,
      flowers: 22,
      palette: ['#aa83c9', '#c7a0db', '#9374b5', '#d5b1df', '#b78ccc'],
      clubs: 4,
      orchids: [
        { drop: 1.58, outward: 0.33, lateral: 0.12, blue: false, blooms: 5 },
        { drop: 1.1, outward: 0.25, lateral: -0.2, blue: true, blooms: 4 },
        { drop: 0.62, outward: 0.36, lateral: 0.22, blue: false, blooms: 3 },
      ],
      leaves: 5,
    },
    {
      x: 3.12,
      scale: 0.66,
      drop: 0.28,
      flowers: 8,
      palette: ['#d1a7cb', '#bd8ebd', '#ddb9d7', '#ae86b5'],
      clubs: 2,
      orchids: [{ drop: 0.45, outward: 0.24, lateral: -0.06, blue: true, blooms: 3 }],
      leaves: 2,
    },
    {
      x: 4.34,
      scale: 0.92,
      drop: 0.74,
      flowers: 13,
      palette: ['#b38fc9', '#9f7ab9', '#c9a6d6', '#d7b7dd'],
      clubs: 3,
      orchids: [
        { drop: 0.98, outward: 0.28, lateral: 0.1, blue: true, blooms: 4 },
        { drop: 0.5, outward: 0.2, lateral: -0.16, blue: false, blooms: 2 },
      ],
      leaves: 3,
    },
  ];

  const anchorY = 4.47;
  const anchorZ = 1.265;
  const jacarandaPalette = specs.map((s) => s.palette.map((c) => new THREE.Color(c)));

  specs.forEach((spec, si) => {
    const anchor = new THREE.Vector3(spec.x, anchorY, anchorZ);
    const palette = jacarandaPalette[si];

    // a tie / little cream ribbon where the bouquet meets the rail
    const tie = new THREE.Mesh(
      new THREE.CylinderGeometry(0.038, 0.043, 0.11, 8, 1),
      mats.cream,
    );
    tie.position.set(spec.x, anchorY - 0.02, anchorZ + 0.015);
    tie.castShadow = true;
    busGroup.add(tie);

    for (let r = 0; r < 2; r++) {
      const ribbon = new THREE.Mesh(new THREE.PlaneGeometry(0.075, 0.3), mats.fabric);
      ribbon.position.set(spec.x + (r === 0 ? -0.055 : 0.05), anchorY - 0.18, anchorZ + 0.06);
      ribbon.rotation.z = r === 0 ? 0.23 : -0.31;
      ribbon.rotation.y = -0.2;
      ribbon.material = mats.fabric;
      busGroup.add(ribbon);
    }

    // three or four asymmetric sub-clusters rather than a neat ball
    const clubs = [];
    for (let c = 0; c < spec.clubs; c++) {
      const ang = rng.range(-Math.PI, Math.PI);
      const rad = c === 0 ? rng.range(0.02, 0.08) : rng.range(0.16, 0.4) * spec.scale;
      clubs.push(
        new THREE.Vector3(
          spec.x + Math.cos(ang) * rad + (c === 1 ? 0.15 : 0),
          anchorY - rng.range(0.03, 0.29) - c * 0.085 * spec.scale,
          anchorZ + 0.07 + Math.sin(ang) * rad * 0.48 + rng.range(-0.02, 0.09),
        ),
      );
    }

    // stems: a handful of visible little branches tying the cloud to the rail
    for (let c = 0; c < clubs.length + 2; c++) {
      const target = clubs[c % clubs.length].clone().add(
        new THREE.Vector3(rng.range(-0.1, 0.1), rng.range(-0.2, -0.02), rng.range(0.02, 0.1)),
      );
      const start = anchor.clone().add(new THREE.Vector3(rng.range(-0.03, 0.03), 0.015, 0.02));
      const mid = start.clone().lerp(target, 0.52).add(
        new THREE.Vector3(rng.range(-0.08, 0.08), rng.range(-0.04, 0.06), rng.range(-0.05, 0.08)),
      );
      const curve = new THREE.CatmullRomCurve3([start, mid, target]);
      stemGeos.push(new THREE.TubeGeometry(curve, 5, 0.0065, 4, false));
    }

    // the jacaranda part of the bouquet
    const flowerTotal = spec.flowers;
    for (let i = 0; i < flowerTotal; i++) {
      const club = clubs[i % clubs.length];
      const spread = 0.1 + spec.scale * 0.19;
      const p = new THREE.Vector3(
        club.x + rng.range(-spread, spread),
        club.y + rng.range(-spread * 0.7, spread * 0.48),
        club.z + rng.range(-spread * 0.42, spread * 0.58),
      );
      const face = new THREE.Vector3(
        rng.range(-0.5, 0.6),
        rng.range(-0.45, 0.32),
        1,
      ).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, Math.PI * 2)));
      const color = palette[rng.int(0, palette.length - 1)].clone();
      color.offsetHSL(rng.range(-0.015, 0.015), rng.range(-0.04, 0.06), rng.range(-0.035, 0.055));
      fList.push({
        position: p,
        quaternion: q,
        scale: rng.range(0.7, 1.12) * (0.72 + spec.scale * 0.2),
        color,
      });
    }

    // a few single blossoms hanging on fine filaments
    const trailing = si === 2 ? 4 : si === 0 ? 2 : si === 4 ? 2 : 1;
    for (let i = 0; i < trailing; i++) {
      const drop = rng.range(0.32, 0.82) * spec.drop;
      const p = new THREE.Vector3(
        spec.x + rng.range(-0.3, 0.34) * spec.scale,
        anchorY - 0.22 - drop,
        anchorZ + rng.range(0.1, 0.3),
      );
      const q = new THREE.Quaternion().setFromUnitVectors(
        UP,
        new THREE.Vector3(rng.range(-0.5, 0.5), -0.55, 1).normalize(),
      );
      const color = palette[rng.int(0, palette.length - 1)].clone();
      fList.push({ position: p, quaternion: q, scale: rng.range(0.55, 0.86), color });
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(spec.x + rng.range(-0.1, 0.1), anchorY - 0.05, anchorZ + 0.02),
        new THREE.Vector3(spec.x + rng.range(-0.15, 0.15), anchorY - drop * 0.45, anchorZ + 0.12),
        p,
      ]);
      stemGeos.push(new THREE.TubeGeometry(curve, 5, 0.0045, 3, false));
    }

    // phalaenopsis stems and blooms
    spec.orchids.forEach((orch, oi) => {
      const start = new THREE.Vector3(
        spec.x + rng.range(-0.08, 0.08),
        anchorY - 0.08,
        anchorZ + 0.03,
      );
      const end = new THREE.Vector3(
        spec.x + orch.lateral * spec.scale + rng.range(-0.16, 0.16),
        anchorY - orch.drop * spec.scale - 0.22,
        anchorZ + 0.12 + orch.outward * spec.scale,
      );
      const c1 = new THREE.Vector3(
        start.x + rng.range(-0.12, 0.12),
        anchorY - orch.drop * spec.scale * 0.22,
        start.z + 0.2,
      );
      const c2 = new THREE.Vector3(
        end.x + orch.lateral * 0.2 + rng.range(-0.12, 0.12),
        anchorY - orch.drop * spec.scale * 0.6,
        end.z + 0.14,
      );
      const curve = new THREE.CatmullRomCurve3([start, c1, c2, end]);
      stemGeos.push(new THREE.TubeGeometry(curve, 12, 0.0058, 4, false));

      const count = orch.blooms;
      for (let b = 0; b < count; b++) {
        const t = 0.27 + (b / Math.max(1, count - 1)) * 0.68;
        const p = curve.getPointAt(Math.min(0.98, t));
        p.x += rng.range(-0.035, 0.035);
        p.z += rng.range(0.02, 0.1);
        const tangent = curve.getTangentAt(Math.min(0.98, t));
        const face = new THREE.Vector3(
          tangent.x * 0.7 + rng.range(-0.3, 0.3),
          Math.max(-0.25, Math.min(0.25, -0.1 + rng.range(-0.3, 0.3))),
          1,
        ).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
        q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(-0.6, 0.6)));
        const baseColor = orch.blue
          ? new THREE.Color(rng.chance(0.4) ? '#c3d8e8' : '#dbe7f0')
          : new THREE.Color(rng.chance(0.25) ? '#f2e4e7' : '#fffaf1');
        baseColor.offsetHSL(rng.range(-0.02, 0.02), 0, rng.range(-0.04, 0.03));
        orchidList.push({
          position: p,
          quaternion: q,
          scale: rng.range(0.75, 1.15) * (oi === 0 ? 1.03 : 0.9),
          color: baseColor,
        });
        if (b === count - 1) {
          // terminal bud
          const bp = curve.getPointAt(0.99).add(new THREE.Vector3(0.01, -0.03, 0.005));
          const bq = new THREE.Quaternion().setFromUnitVectors(UP, face);
          budList.push({
            position: bp,
            quaternion: bq,
            scale: rng.range(0.028, 0.04),
            color: new THREE.Color(orch.blue ? '#c6d9e7' : '#f6f0e7'),
          });
        }
      }

      // long leaves fanning from the tie
      const leafN = oi === 0 ? Math.max(2, spec.leaves - 1) : 1;
      for (let l = 0; l < leafN; l++) {
        const dir = new THREE.Vector3(
          rng.range(-0.45, 0.55),
          -0.65 + rng.range(-0.2, 0.1),
          rng.range(0.1, 0.6),
        ).normalize();
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), dir);
        orchidLeafList.push({
          position: new THREE.Vector3(
            spec.x + rng.range(-0.13, 0.13),
            anchorY - rng.range(0.07, 0.24),
            anchorZ + rng.range(-0.02, 0.13),
          ),
          quaternion: q,
          scale: rng.range(0.7, 1.32) * spec.scale,
          color: new THREE.Color(rng.chance(0.4) ? '#51664d' : '#687b5e'),
        });
      }
    });

    // small sprigs of feathery jacaranda leaf
    for (let l = 0; l < spec.leaves; l++) {
      const face = new THREE.Vector3(
        rng.range(-0.5, 0.5),
        rng.range(-0.25, 0.4),
        1,
      ).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(UP, face);
      q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, rng.range(0, Math.PI * 2)));
      canopyLeafList.push({
        position: new THREE.Vector3(
          spec.x + rng.range(-0.32, 0.36) * spec.scale,
          anchorY - rng.range(0.1, 0.54) * spec.scale,
          anchorZ + rng.range(0.04, 0.2),
        ),
        quaternion: q,
        scale: rng.range(0.52, 0.92) * spec.scale,
        color: new THREE.Color(rng.chance(0.45) ? '#53654f' : '#6e7e5f'),
      });
    }
  });

  // merge all fine stems into one shadow-casting mesh
  if (stemGeos.length) {
    const merged = mergeGeometries(stemGeos, false);
    stemGeos.forEach((g) => g.dispose());
    const stems = new THREE.Mesh(merged, mats.stem);
    stems.castShadow = true;
    busGroup.add(stems);
  }

  const flowerMesh = buildInstancedMesh(botany.flower, mats.flower, fList, { shadow: true });
  flowerMesh.frustumCulled = false;
  busGroup.add(flowerMesh);

  const orchidMesh = buildInstancedMesh(botany.orchid, mats.orchid, orchidList, { shadow: false });
  orchidMesh.frustumCulled = false;
  busGroup.add(orchidMesh);

  const orchidLeaves = buildInstancedMesh(botany.orchidLeaf, mats.leaf, orchidLeafList, { shadow: false });
  orchidLeaves.frustumCulled = false;
  busGroup.add(orchidLeaves);

  const canopyLeaves = buildInstancedMesh(botany.canopyLeaf, mats.leaf, canopyLeafList, { shadow: false });
  canopyLeaves.frustumCulled = false;
  busGroup.add(canopyLeaves);

  const budMaterial = new THREE.MeshStandardMaterial({
    color: 0xf5eee4,
    roughness: 0.55,
    metalness: 0,
  });
  const buds = new THREE.InstancedMesh(
    new THREE.SphereGeometry(1, 6, 5),
    budMaterial,
    Math.max(1, budList.length),
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < budList.length; i++) {
    const b = budList[i];
    dummy.position.copy(b.position);
    dummy.quaternion.copy(b.quaternion);
    dummy.scale.set(b.scale * 0.8, b.scale * 1.8, b.scale * 0.8);
    dummy.updateMatrix();
    buds.setMatrixAt(i, dummy.matrix);
    buds.setColorAt(i, b.color);
  }
  buds.instanceMatrix.needsUpdate = true;
  if (buds.instanceColor) buds.instanceColor.needsUpdate = true;
  busGroup.add(buds);

  return {
    flowerMesh,
    orchidMesh,
    center: specs.map((s) => new THREE.Vector3(s.x, 4.2, 1.3)),
  };
}

function makeLicensePlate() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#e9e2d2';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = '#6e6570';
  ctx.strokeRect(4, 4, 248, 88);
  ctx.fillStyle = '#4a444d';
  ctx.font = '500 39px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('云 A · K0426', 128, 58);
  ctx.font = '400 16px Georgia, serif';
  ctx.fillText('JACARANDA TOUR', 128, 79);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBus(renderer, tex, mats) {
  const botany = getBotanicalGeometries();
  const bus = new THREE.Group();
  bus.name = 'jacaranda-tour-bus';
  bus.position.set(LAYOUT.BUS.x, LAYOUT.ROAD.y + 0.005, LAYOUT.BUS.z);

  const rng = createRNG(12045);

  /* underframe and wheels ------------------------------------------ */
  addMesh(bus, rb(L - 0.8, 0.32, W - 0.25, 0.08), mats.busInterior, 0, 0.62, 0, { cast: true });

  for (const wx of [-4.0, 3.32]) {
    for (const side of [-1, 1]) {
      const z = side * (W / 2 - 0.1);
      const wheel = createWheelMesh(mats);
      wheel.position.set(wx, 0.6, z + side * 0.012);
      if (side < 0) wheel.rotation.y = Math.PI;
      bus.add(wheel);

      // a painted fender arc over the top of the wheel
      const archOuter = new THREE.Mesh(
        new THREE.TorusGeometry(0.7, 0.06, 5, 28, Math.PI),
        mats.lavenderPaint,
      );
      archOuter.position.set(wx, 0.6, z + side * 0.052);
      if (side < 0) archOuter.rotation.y = Math.PI;
      archOuter.castShadow = true;
      bus.add(archOuter);
      const archInner = new THREE.Mesh(
        new THREE.TorusGeometry(0.635, 0.022, 4, 26, Math.PI),
        mats.champagne,
      );
      archInner.position.set(wx, 0.6, z + side * 0.057);
      if (side < 0) archInner.rotation.y = Math.PI;
      bus.add(archInner);
    }
  }

  /* lower deck body ------------------------------------------------ */
  const lowerY = 1.28;
  const lowerBody = addMesh(
    bus,
    rb(L, 1.15, W, 0.2, 4),
    mats.lavenderPaint,
    0,
    lowerY,
    0,
    { cast: true, receive: true },
  );

  // a dark shadow gap below the painted body
  addMesh(bus, rb(L - 0.05, 0.12, W - 0.02, 0.04), mats.lavenderDark, 0, 0.72, 0, {
    cast: true,
  });

  // waistline / belt strip
  for (const side of [-1, 1]) {
    addMesh(
      bus,
      new THREE.BoxGeometry(L - 0.22, 0.045, 0.035),
      mats.creamPaint,
      0,
      1.05,
      side * (W / 2 + 0.005),
    );
    addMesh(
      bus,
      new THREE.BoxGeometry(L - 0.6, 0.018, 0.025),
      mats.champagne,
      0,
      1.13,
      side * (W / 2 + 0.012),
    );
  }

  // side branding
  for (const side of [-1, 1]) {
    const brand = new THREE.Mesh(
      new THREE.PlaneGeometry(4.15, 1.04),
      new THREE.MeshStandardMaterial({
        map: tex.busSide,
        transparent: true,
        depthWrite: false,
        roughness: 0.46,
        metalness: 0.03,
        color: 0xffffff,
        toneMapped: true,
      }),
    );
    brand.position.set(0.9, 1.27, side * (W / 2 + 0.006));
    if (side < 0) brand.rotation.y = Math.PI;
    bus.add(brand);
  }

  // subtle lower body shut-lines so the flanks are not a single slab
  for (const x of [-4.25, -3.02, 3.95, 4.52]) {
    for (const side of [-1, 1]) {
      addMesh(
        bus,
        new THREE.BoxGeometry(0.012, 0.48, 0.012),
        mats.lavenderDark,
        x,
        1.26,
        side * (W / 2 + 0.012),
      );
    }
  }

  // a very soft grounded shade over the lower flank, like the ambient
  // occlusion under a coach's window line
  const flankShadeTex = makeBusShadeTexture(renderer);
  const flankShadeMat = new THREE.MeshBasicMaterial({
    map: flankShadeTex,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  for (const side of [-1, 1]) {
    const shadePlane = new THREE.Mesh(new THREE.PlaneGeometry(9.4, 1.12), flankShadeMat);
    shadePlane.position.set(0, 1.29, side * (W / 2 + 0.016));
    shadePlane.renderOrder = 2;
    if (side < 0) shadePlane.rotation.y = Math.PI;
    bus.add(shadePlane);
  }

  /* window sill and roof band ------------------------------------- */
  addMesh(bus, rb(L - 0.06, 0.09, W + 0.015, 0.03), mats.creamPaint, 0, 1.83, 0, {
    cast: true,
  });
  addMesh(bus, rb(L - 0.08, 0.33, W + 0.02, 0.12), mats.lavenderPaint, 0, 3.12, 0, {
    cast: true,
    receive: true,
  });

  // a thin shadow line under the coach window band and roofline keeps
  // the large flank from reading as a single flat plane
  for (const side of [-1, 1]) {
    addMesh(
      bus,
      new THREE.BoxGeometry(L - 0.48, 0.018, 0.035),
      new THREE.MeshStandardMaterial({ color: 0x554b5d, roughness: 0.8 }),
      0,
      1.795,
      side * (W / 2 + 0.028),
    );
    addMesh(
      bus,
      new THREE.BoxGeometry(L - 0.48, 0.014, 0.028),
      new THREE.MeshStandardMaterial({ color: 0x574b58, roughness: 0.8 }),
      0,
      2.925,
      side * (W / 2 + 0.032),
    );
  }
  addMesh(bus, rb(L - 0.2, 0.055, W + 0.045, 0.02), mats.creamPaint, 0, 2.965, 0, {
    cast: true,
  });
  addMesh(bus, new THREE.BoxGeometry(L - 0.28, 0.018, W + 0.06), mats.champagne, 0, 3.0, 0);

  /* window band ---------------------------------------------------- */
  const winBottom = 1.88;
  const winTop = 2.94;
  const winH = winTop - winBottom;
  const winGeo = new THREE.ShapeGeometry(roundedRectShape(1.36, winH, 0.075), 8);
  const driverWinGeo = new THREE.ShapeGeometry(roundedRectShape(0.55, winH, 0.06), 6);
  const windowCentres = [-2.28, -0.77, 0.84, 2.45, 4.06];
  const reflectionTex = makeGlassReflectionTexture(renderer);

  /* The lower deck is a real dark cabin rather than an open body:
     an opaque far wall, a plum floor just above the sill, and tinted
     glass with long soft reflections. */
  addMesh(
    bus,
    new THREE.BoxGeometry(L - 0.35, winH + 0.1, 0.16),
    mats.busInterior,
    0,
    winBottom + winH / 2,
    -W / 2 + 0.16,
    { receive: true },
  );
  addMesh(
    bus,
    new THREE.PlaneGeometry(L - 0.6, winH + 0.03),
    new THREE.MeshStandardMaterial({ color: 0x302536, roughness: 0.88 }),
    0,
    winBottom + winH / 2 + 0.015,
    -W / 2 + 0.255,
  );
  // long, quiet panels and warm reading lamps on the far cabin wall
  for (let i = 0; i < 8; i++) {
    addMesh(
      bus,
      new THREE.BoxGeometry(0.025, winH - 0.2, 0.018),
      mats.champagne,
      -4.2 + i * 1.19,
      winBottom + winH / 2,
      -W / 2 + 0.265,
    );
  }
  for (const x of [-3.6, -1.5, 0.6, 2.7, 4.3]) {
    addMesh(
      bus,
      new THREE.BoxGeometry(0.14, 0.035, 0.03),
      mats.busInteriorGlow,
      x,
      2.86,
      -W / 2 + 0.28,
    );
  }

  const windowSealGeo = roundedFrameGeometry(1.46, winH + 0.1, 0.11, 0.033);
  const driverSealGeo = roundedFrameGeometry(0.64, winH + 0.1, 0.1, 0.028);
  const sealMat = new THREE.MeshStandardMaterial({ color: 0x2a2630, roughness: 0.65, metalness: 0.15 });

  for (let i = 0; i < windowCentres.length; i++) {
    const x = windowCentres[i];
    const seal = new THREE.Mesh(windowSealGeo, sealMat);
    seal.position.set(x, winBottom + winH / 2, W / 2 + 0.002);
    bus.add(seal);

    const glass = new THREE.Mesh(winGeo, mats.busGlass);
    glass.position.set(x, winBottom + winH / 2, W / 2 + 0.015);
    glass.renderOrder = 3;
    bus.add(glass);

    const reflection = new THREE.Mesh(
      new THREE.PlaneGeometry(1.32, winH - 0.05),
      new THREE.MeshBasicMaterial({
        map: reflectionTex,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        toneMapped: false,
      }),
    );
    reflection.position.set(x, winBottom + winH / 2, W / 2 + 0.027);
    reflection.renderOrder = 4;
    bus.add(reflection);

    // thin champagne inner reflection line
    const glint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.035),
      mats.glassReflect,
    );
    glint.position.set(x - 0.09, winTop - 0.18, W / 2 + 0.035);
    glint.rotation.z = -0.28;
    bus.add(glint);
  }

  // driver window by the door
  const drvSeal = new THREE.Mesh(driverSealGeo, sealMat);
  drvSeal.position.set(-4.43, winBottom + winH / 2, W / 2 + 0.002);
  bus.add(drvSeal);
  const drv = new THREE.Mesh(driverWinGeo, mats.busGlass);
  drv.position.set(-4.43, winBottom + winH / 2, W / 2 + 0.015);
  drv.renderOrder = 3;
  bus.add(drv);
  const drvReflect = new THREE.Mesh(
    new THREE.PlaneGeometry(0.5, winH - 0.08),
    new THREE.MeshBasicMaterial({
      map: reflectionTex,
      transparent: true,
      opacity: 0.13,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    }),
  );
  drvReflect.position.set(-4.43, winBottom + winH / 2, W / 2 + 0.028);
  drvReflect.renderOrder = 4;
  bus.add(drvReflect);

  // The front remains an open cabin behind clear glazing; two slim
  // corner pillars carry the roof instead of a full blank bulkhead.
  for (const z of [-1, 1]) {
    addMesh(
      bus,
      rb(0.24, winH + 0.08, 0.16, 0.035, 2),
      mats.lavenderPaint,
      -L / 2 + 0.18,
      winBottom + winH / 2,
      z * (W / 2 - 0.09),
      { cast: true },
    );
  }
  addMesh(
    bus,
    new THREE.BoxGeometry(0.2, winH + 0.08, W - 0.1),
    mats.lavenderPaint,
    L / 2 - 0.19,
    winBottom + winH / 2,
    0,
    { cast: true },
  );

  // window mullions and frame rails
  const frameZ = W / 2 + 0.04;
  addMesh(bus, new THREE.BoxGeometry(L - 0.5, 0.05, 0.08), mats.creamPaint, 0, winTop - 0.008, frameZ);
  addMesh(bus, new THREE.BoxGeometry(L - 0.5, 0.055, 0.08), mats.creamPaint, 0, winBottom + 0.008, frameZ);
  const postXs = [-4.78, -4.07, -3.2, -1.56, -0.06, 1.53, 3.12, 4.78];
  for (const x of postXs) {
    addMesh(bus, rb(0.06, winH + 0.09, 0.08, 0.016, 2), mats.creamPaint, x, winBottom + winH / 2, frameZ, {
      cast: true,
    });
  }
  for (const x of [-1.56, -0.06, 1.53, 3.12]) {
    addMesh(bus, new THREE.BoxGeometry(0.02, winH - 0.02, 0.022), mats.champagne, x, winBottom + winH / 2, frameZ - 0.015);
  }

  // door
  const door = new THREE.Group();
  door.position.set(-3.63, 0, W / 2 + 0.03);
  const doorGlassH = 1.32;
  const doorGlass = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRectShape(0.82, doorGlassH, 0.045), 6),
    mats.busGlass,
  );
  doorGlass.position.set(0, 2.2, 0.012);
  doorGlass.renderOrder = 3;
  door.add(doorGlass);

  addMesh(door, rb(0.9, 0.18, 0.05, 0.035), mats.lavenderPaint, 0, 1.5, 0, { cast: true });
  addMesh(door, rb(0.07, 2.21, 0.07, 0.02), mats.creamPaint, -0.43, 1.765, 0, { cast: true });
  addMesh(door, rb(0.07, 2.21, 0.07, 0.02), mats.creamPaint, 0.43, 1.765, 0, { cast: true });
  addMesh(door, rb(0.9, 0.07, 0.07, 0.02), mats.creamPaint, 0, 2.87, 0, { cast: true });
  addMesh(door, new THREE.BoxGeometry(0.025, 2.1, 0.02), mats.darkChrome, 0, 1.76, 0.045);
  addMesh(door, new THREE.BoxGeometry(0.16, 0.035, 0.035), mats.champagne, 0.19, 1.76, 0.06);
  addMesh(door, new THREE.BoxGeometry(0.88, 0.055, 0.06), mats.creamPaint, 0, 0.675, 0);

  // lower door leaf and a flush brass threshold
  addMesh(door, rb(0.78, 0.72, 0.05, 0.03), mats.lavenderPaint, 0, 1.02, 0, { cast: true });
  addMesh(door, new THREE.BoxGeometry(0.82, 0.035, 0.062), mats.champagne, 0, 1.39, 0);
  addMesh(door, new THREE.BoxGeometry(0.72, 0.018, 0.04), mats.champagne, 0, 1.88, 0.005);
  addMesh(door, new THREE.BoxGeometry(0.74, 0.008, 0.06), mats.creamPaint, 0, 2.54, 0.025);
  bus.add(door);

  /* lower interior ------------------------------------------------- */
  const interior = new THREE.Group();
  interior.position.y = 0;
  bus.add(interior);

  // the floor sits just above the painted waist; this removes the
  // bright "open shelf" that otherwise reads through the glass
  addMesh(interior, new THREE.BoxGeometry(L - 0.72, 0.035, W - 0.2), mats.busFloor, 0, 1.87, 0, {
    receive: true,
  });
  addMesh(
    interior,
    new THREE.BoxGeometry(L - 0.95, 0.045, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x4b3846, roughness: 0.95 }),
    0,
    1.9,
    0,
  );
  addMesh(
    interior,
    new THREE.BoxGeometry(L - 1.1, 0.028, 0.035),
    mats.champagne,
    0,
    1.895,
    -0.3,
  );
  // a low inner wall and upholstered panels give the cabin depth
  addMesh(
    interior,
    new THREE.BoxGeometry(L - 0.8, 0.6, 0.04),
    new THREE.MeshStandardMaterial({ color: 0x3e3040, roughness: 0.92 }),
    0,
    2.18,
    -W / 2 + 0.27,
  );

  const lowerSeatGeo = makeSeatGeometry(true);
  const lowerSeats = new THREE.InstancedMesh(lowerSeatGeo, mats.seatFabric, 10);
  const dummy = new THREE.Object3D();
  let si = 0;
  for (const x of [-2.38, -0.82, 0.75, 2.32]) {
    for (const z of [-0.54, 0.54]) {
      dummy.position.set(x, 1.88, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      lowerSeats.setMatrixAt(si, dummy.matrix);
      si++;
    }
  }
  lowerSeats.count = si;
  lowerSeats.instanceMatrix.needsUpdate = true;
  lowerSeats.castShadow = true;
  interior.add(lowerSeats);

  // the driver's seat is a single real seat, tucked to the far side
  const driverSeat = new THREE.Mesh(lowerSeatGeo, mats.seatFabric);
  driverSeat.position.set(-4.13, 1.88, -0.5);
  driverSeat.castShadow = true;
  interior.add(driverSeat);

  // ceiling and warm cabin lights
  addMesh(interior, new THREE.BoxGeometry(L - 0.8, 0.04, W - 0.28), mats.busInterior, 0, 2.92, 0);
  const cabinLights = [];
  const cabinPointLights = [];
  for (const x of [-2.8, -0.9, 1.0, 2.9]) {
    const light = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.035, 10), mats.busInteriorGlow);
    light.position.set(x, 2.88, 0);
    interior.add(light);
    cabinLights.push(light);
    const glow = new THREE.PointLight(0xffb066, 0.0, 5.4, 2);
    glow.position.set(x, 2.48, 0.12);
    interior.add(glow);
    cabinPointLights.push(glow);
  }

  const interiorLight = new THREE.PointLight(0xffa95c, 0.0, 8, 2);
  interiorLight.position.set(0, 2.15, 0.1);
  interior.add(interiorLight);

  // stanchion poles, kept just inside the glazing line
  for (const x of [-1.55, 1.5, 3.95]) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.12, 6), mats.chrome);
    pole.position.set(x, 2.34, 0.94);
    interior.add(pole);
  }

  // low driving console and wheel, visible through the clear screen
  addMesh(interior, rb(0.38, 0.2, W - 0.55, 0.045, 3), mats.busInterior, -4.58, 1.98, 0, {
    receive: true,
  });
  addMesh(interior, rb(0.3, 0.035, W - 0.6, 0.012, 1), mats.champagne, -4.47, 2.095, 0);
  addMesh(interior, rb(0.28, 0.06, 0.34, 0.02, 1), mats.busInterior, -4.42, 2.13, -0.5);
  addMesh(interior, new THREE.BoxGeometry(0.74, 0.04, W - 0.36), mats.busInterior, -4.52, 2.915, 0);
  const wheelRing = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.021, 5, 20), mats.darkChrome);
  wheelRing.rotation.y = Math.PI / 2;
  wheelRing.rotation.z = 0.08;
  wheelRing.position.set(-4.47, 2.25, -0.5);
  interior.add(wheelRing);
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.35;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.14, 0.018), mats.darkChrome);
    spoke.position.set(-4.47, 2.25 + Math.cos(a) * 0.07, -0.5 + Math.sin(a) * 0.07);
    spoke.rotation.x = a;
    interior.add(spoke);
  }
  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.035, 12), mats.champagne);
  wheelHub.rotation.z = Math.PI / 2;
  wheelHub.position.set(-4.47, 2.25, -0.5);
  interior.add(wheelHub);
  const wheelColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.24, 6), mats.darkChrome);
  wheelColumn.rotation.z = Math.PI / 2 - 0.12;
  wheelColumn.position.set(-4.56, 2.18, -0.5);
  interior.add(wheelColumn);

  /* upper open deck ------------------------------------------------ */
  const upper = new THREE.Group();
  bus.add(upper);

  addMesh(upper, rb(L - 0.24, 0.16, W - 0.03, 0.04), mats.lavenderPaint, 0, 3.35, 0, {
    cast: true,
    receive: true,
  });
  addMesh(upper, new THREE.BoxGeometry(L - 0.58, 0.022, W - 0.34), mats.busFloor, 0, 3.44, 0);
  addMesh(upper, new THREE.BoxGeometry(L - 0.6, 0.008, 0.08), mats.creamPaint, 0, 3.452, 0.83);
  addMesh(upper, new THREE.BoxGeometry(L - 0.6, 0.008, 0.08), mats.creamPaint, 0, 3.452, -0.83);
  // edge trim
  for (const z of [-1.22, 1.22]) {
    addMesh(upper, new THREE.BoxGeometry(L - 0.4, 0.06, 0.055), mats.creamPaint, 0, 3.46, z);
  }
  for (const x of [-L / 2 + 0.23, L / 2 - 0.23]) {
    addMesh(upper, new THREE.BoxGeometry(0.06, 0.06, W - 0.3), mats.creamPaint, x, 3.46, 0);
  }

  // upper seats
  const upperSeatGeo = makeSeatGeometry(false);
  const upperSeats = new THREE.InstancedMesh(upperSeatGeo, mats.seatFabric, 12);
  let ui = 0;
  for (const x of [-2.95, -1.34, 0.29, 1.92, 3.54]) {
    for (const z of [-0.55, 0.55]) {
      dummy.position.set(x, 3.47, z);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      upperSeats.setMatrixAt(ui, dummy.matrix);
      ui++;
    }
  }
  upperSeats.count = ui;
  upperSeats.instanceMatrix.needsUpdate = true;
  upperSeats.castShadow = true;
  upper.add(upperSeats);

  // a little console at the front of the open deck
  addMesh(upper, new THREE.BoxGeometry(0.4, 0.18, W - 0.5), mats.lavenderDark, -4.4, 3.58, 0, {
    cast: true,
  });
  addMesh(upper, new THREE.BoxGeometry(0.32, 0.035, W - 0.58), mats.champagne, -4.4, 3.69, 0);

  // railing posts
  const railYTop = 4.47;
  const railMat = mats.champagne;
  const railGroup = new THREE.Group();
  const railXs = [];
  for (let i = 0; i < 12; i++) railXs.push(-4.52 + i * (9.04 / 11));
  for (const x of railXs) {
    for (const z of [-1.21, 1.21]) {
      const a = new THREE.Vector3(x, 3.47, z);
      const b = new THREE.Vector3(x, railYTop, z);
      addRailCylinder(railGroup, railMat, a, b, 0.018);
    }
  }
  for (const z of [-0.72, -0.2, 0.32, 0.84, 1.21, -1.21]) {
    for (const x of [-4.67, 4.67]) {
      // skip duplicate corners on the side rails
      if ((x < 0 && z === 1.21) || (x > 0 && z === 1.21)) {
        if (Math.abs(z) === 1.21) continue;
      }
      addRailCylinder(
        railGroup,
        railMat,
        new THREE.Vector3(x, 3.47, z),
        new THREE.Vector3(x, railYTop, z),
        0.018,
      );
    }
  }
  // horizontal rails: thin top and a mid rail
  for (const z of [-1.21, 1.21]) {
    addRailCylinder(
      railGroup,
      railMat,
      new THREE.Vector3(-L / 2 + 0.3, railYTop, z),
      new THREE.Vector3(L / 2 - 0.3, railYTop, z),
      0.021,
    );
    addRailCylinder(
      railGroup,
      railMat,
      new THREE.Vector3(-L / 2 + 0.3, 4.06, z),
      new THREE.Vector3(L / 2 - 0.3, 4.06, z),
      0.011,
    );
    addRailCylinder(
      railGroup,
      railMat,
      new THREE.Vector3(-L / 2 + 0.3, 3.74, z),
      new THREE.Vector3(L / 2 - 0.3, 3.74, z),
      0.009,
    );
  }
  for (const x of [-L / 2 + 0.3, L / 2 - 0.3]) {
    addRailCylinder(
      railGroup,
      railMat,
      new THREE.Vector3(x, railYTop, -W / 2 + 0.07),
      new THREE.Vector3(x, railYTop, W / 2 - 0.07),
      0.021,
    );
    addRailCylinder(
      railGroup,
      railMat,
      new THREE.Vector3(x, 4.06, -W / 2 + 0.07),
      new THREE.Vector3(x, 4.06, W / 2 - 0.07),
      0.011,
    );
  }
  // corner caps
  for (const x of [-4.67, 4.67]) {
    for (const z of [-1.21, 1.21]) {
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), mats.goldBright);
      cap.position.set(x, railYTop + 0.015, z);
      railGroup.add(cap);
    }
  }
  upper.add(railGroup);

  /* front / rear details ------------------------------------------- */
  // clear coach windscreen
  const windshield = new THREE.Mesh(
    new THREE.ShapeGeometry(roundedRectShape(1.92, 1.0, 0.1), 8),
    mats.busGlass,
  );
  windshield.position.set(-L / 2 - 0.006, 2.4, 0);
  windshield.rotation.y = -Math.PI / 2;
  windshield.renderOrder = 3;
  bus.add(windshield);
  const windshieldReflection = new THREE.Mesh(
    new THREE.PlaneGeometry(1.8, 0.86),
    new THREE.MeshBasicMaterial({
      map: reflectionTex,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
  );
  windshieldReflection.position.set(-L / 2 - 0.035, 2.4, 0);
  windshieldReflection.rotation.y = -Math.PI / 2;
  windshieldReflection.renderOrder = 4;
  bus.add(windshieldReflection);

  // cream surround instead of a solid front panel
  addMesh(bus, rb(0.06, 0.075, 2.2, 0.02), mats.creamPaint, -L / 2 - 0.03, 2.935, 0);
  addMesh(bus, rb(0.06, 0.13, 2.2, 0.02), mats.creamPaint, -L / 2 - 0.03, 1.86, 0);
  for (const z of [-1.06, 1.06]) {
    addMesh(bus, rb(0.06, 1.16, 0.13, 0.02), mats.creamPaint, -L / 2 - 0.03, 2.4, z);
  }
  for (const z of [-1.17, 1.17]) {
    addMesh(bus, rb(0.05, 1.12, 0.2, 0.02), mats.lavenderPaint, -L / 2 - 0.005, 2.4, z, {
      cast: true,
    });
  }

  // windscreen wipers sit on the clear glass
  for (const z of [-0.66, 0.15]) {
    const wiper = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.6, 4), mats.iron);
    wiper.position.set(-L / 2 - 0.055, 2.08, z);
    wiper.rotation.z = Math.PI / 2;
    wiper.rotation.y = 0.68;
    bus.add(wiper);
  }

  // bumper, headlights and grille
  addMesh(bus, rb(0.18, 0.35, W - 0.12, 0.07), mats.lavenderDark, -L / 2 + 0.02, 0.85, 0, {
    cast: true,
  });
  for (const side of [-1, 1]) {
    const headlight = new THREE.Mesh(
      new THREE.CircleGeometry(0.17, 20),
      new THREE.MeshStandardMaterial({
        color: 0xf6ead2,
        emissive: 0xffd7a0,
        emissiveIntensity: 0.15,
        roughness: 0.18,
        metalness: 0.2,
      }),
    );
    headlight.position.set(-L / 2 - 0.095, 1.32, side * 0.83);
    headlight.rotation.y = -Math.PI / 2;
    bus.add(headlight);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.175, 0.028, 5, 20), mats.chrome);
    ring.position.set(-L / 2 - 0.093, 1.32, side * 0.83);
    ring.rotation.y = -Math.PI / 2;
    bus.add(ring);
    const fog = new THREE.Mesh(new THREE.CircleGeometry(0.065, 12), mats.champagne);
    fog.position.set(-L / 2 - 0.095, 0.98, side * 0.85);
    fog.rotation.y = -Math.PI / 2;
    bus.add(fog);
  }

  // grille slats
  for (let i = 0; i < 4; i++) {
    addMesh(
      bus,
      new THREE.BoxGeometry(0.035, 0.025, 1.05),
      mats.chrome,
      -L / 2 - 0.075,
      0.97 - i * 0.035,
      0,
    );
  }

  const plateMat = new THREE.MeshBasicMaterial({ map: makeLicensePlate() });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), plateMat);
  plate.position.set(-L / 2 - 0.093, 0.84, 0);
  plate.rotation.y = -Math.PI / 2;
  bus.add(plate);

  // side mirrors
  for (const side of [-1, 1]) {
    const armCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-L / 2 + 0.26, 2.83, side * (W / 2 - 0.05)),
      new THREE.Vector3(-L / 2 + 0.07, 2.75, side * (W / 2 + 0.24)),
      new THREE.Vector3(-L / 2 - 0.02, 2.6, side * (W / 2 + 0.42)),
    ]);
    const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 8, 0.018, 5, false), mats.darkChrome);
    arm.castShadow = true;
    bus.add(arm);
    const mirror = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), mats.darkChrome);
    mirror.scale.set(0.09, 0.18, 0.055);
    mirror.position.set(-L / 2 - 0.02, 2.6, side * (W / 2 + 0.42));
    mirror.rotation.z = 0.1;
    mirror.castShadow = true;
    bus.add(mirror);
    const mirrorGlass = new THREE.Mesh(
      new THREE.CircleGeometry(0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x9ba4ab, roughness: 0.12, metalness: 0.75 }),
    );
    mirrorGlass.scale.set(0.8, 1, 1);
    mirrorGlass.position.set(-L / 2 - 0.07, 2.6, side * (W / 2 + 0.42));
    mirrorGlass.rotation.y = -side * 0.22;
    bus.add(mirrorGlass);
  }

  // rear face, lights, balcony
  const rearPanel = addMesh(bus, rb(0.12, 2.25, W - 0.1, 0.06), mats.lavenderPaint, L / 2 - 0.04, 1.98, 0, {
    cast: true,
  });
  for (const side of [-1, 1]) {
    const taillight = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.23, 0.34),
      new THREE.MeshStandardMaterial({
        color: 0x8e3a45,
        emissive: 0x661b25,
        emissiveIntensity: 0.5,
        roughness: 0.25,
      }),
    );
    taillight.position.set(L / 2 + 0.02, 1.33, side * 0.82);
    bus.add(taillight);
  }
  addMesh(bus, new THREE.BoxGeometry(0.025, 1.05, W - 0.3), mats.busInterior, L / 2 + 0.015, 2.4, 0);
  const rearWindow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.82), mats.busGlassTint);
  rearWindow.position.set(L / 2 + 0.035, 2.4, 0);
  rearWindow.rotation.y = Math.PI / 2;
  bus.add(rearWindow);
  addMesh(bus, new THREE.BoxGeometry(0.04, 0.07, W - 0.45), mats.champagne, L / 2 + 0.03, 3.02, 0);

  // rear ladder, thin and unobtrusive
  for (const z of [-0.62, -0.86]) {
    const ladderRail = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.55, 5), mats.champagne);
    ladderRail.position.set(L / 2 + 0.1, 2.76, z);
    bus.add(ladderRail);
  }
  for (let i = 0; i < 5; i++) {
    addRailCylinder(
      bus,
      mats.champagne,
      new THREE.Vector3(L / 2 + 0.1, 2.2 + i * 0.29, -0.86),
      new THREE.Vector3(L / 2 + 0.1, 2.2 + i * 0.29, -0.62),
      0.009,
    );
  }

  /* flowers on the railing ----------------------------------------- */
  const bouquet = makeBouquets(renderer, tex, mats, bus, botany);

  /* a few fallen flowers in the upper aisle for a hand-made feel ----- */
  const aislePetals = [];
  for (let i = 0; i < 14; i++) {
    const pos = new THREE.Vector3(
      rng.range(-4.3, 4.3),
      3.457,
      rng.range(-0.36, 0.36),
    );
    const q = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(-Math.PI / 2 + rng.range(-0.1, 0.1), rng.range(0, Math.PI * 2), rng.range(-0.15, 0.15)),
    );
    aislePetals.push({
      position: pos,
      quaternion: q,
      scale: rng.range(0.66, 1.05),
      color: new THREE.Color(rng.chance(0.2) ? '#cda3c5' : '#9a78ae'),
    });
  }
  const aisleFlowers = buildInstancedMesh(botany.flower, mats.flower, aislePetals, { shadow: false });
  bus.add(aisleFlowers);

  // night glow overlay on the windows
  const nightWindows = new THREE.Group();
  for (const x of windowCentres) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(1.28, 0.95), mats.windowGlow);
    p.position.set(x, winBottom + winH / 2, W / 2 + 0.032);
    p.renderOrder = 6;
    nightWindows.add(p);
  }
  bus.add(nightWindows);

  bus.traverse((o) => {
    if (o.isMesh && o.material && o.material.isMeshStandardMaterial) {
      o.receiveShadow = true;
    }
  });
  // glass shouldn't receive blocky shadows
  bus.traverse((o) => {
    if (o.isMesh && o.material === mats.busGlass) o.receiveShadow = false;
  });

  return {
    group: bus,
    bouquet,
    interiorLight,
    nightWindows,
    cabinLights,
    cabinPointLights,
    anchors: bouquet.center,
  };
}

