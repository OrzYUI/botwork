import * as THREE from 'three';

/** Shared materials. Geometry gets instanced wherever possible; these
 *  materials are reused by every tree, petal and seat in the scene. */
export function createMaterials(renderer, tex) {
  const cloneTex = (t, rx = 1, ry = 1) => {
    const n = t.clone();
    n.repeat.set(rx, ry);
    n.needsUpdate = true;
    return n;
  };

  const woodFront = cloneTex(tex.wood, 2.1, 1);
  const woodSide = cloneTex(tex.wood, 1.15, 1);

  const standard = (o) => new THREE.MeshStandardMaterial(o);

  const M = {
    woodFront: standard({ map: woodFront, color: 0xffffff, roughness: 0.72, metalness: 0.02 }),
    woodSide: standard({ map: woodSide, color: 0xf2ece2, roughness: 0.74, metalness: 0.015 }),
    bark: standard({
      map: tex.bark,
      color: 0xf0e1d2,
      roughness: 0.86,
      metalness: 0,
      bumpMap: tex.bark,
      bumpScale: 0.07,
    }),
    woodDark: standard({ color: 0x4d3f37, roughness: 0.82 }),
    sidewalk: standard({ map: tex.sidewalk, color: 0xcbc2b6, roughness: 0.9, metalness: 0 }),
    asphalt: new THREE.MeshPhysicalMaterial({
      map: tex.asphalt,
      color: 0xdedfe3,
      roughness: 0.62,
      metalness: 0.04,
      clearcoat: 0.18,
      clearcoatRoughness: 0.55,
      envMapIntensity: 0.55,
    }),
    stone: standard({ map: tex.stone, color: 0xd5cec1, roughness: 0.82 }),
    stoneLight: standard({ map: tex.stone, color: 0xe2dbce, roughness: 0.8 }),
    stoneDark: standard({ color: 0x8c8278, roughness: 0.92 }),
    grout: standard({ color: 0x6f675f, roughness: 1 }),
    iron: standard({ color: 0x37363b, roughness: 0.62, metalness: 0.55 }),
    ironSoft: standard({ color: 0x514c4f, roughness: 0.7, metalness: 0.35 }),
    bronze: standard({ color: 0x6d5a48, roughness: 0.55, metalness: 0.55 }),
    paintLine: standard({ color: 0xe9e0ca, roughness: 0.82, transparent: true, opacity: 0.8 }),
    paintLineDim: standard({ color: 0xd5cbb5, roughness: 0.9, transparent: true, opacity: 0.48 }),
    cream: standard({ color: 0xe9e0d1, roughness: 0.52, metalness: 0.03 }),
    warmWhite: standard({ color: 0xf0e8db, roughness: 0.48, metalness: 0.04 }),
    creamPaint: new THREE.MeshPhysicalMaterial({
      color: 0xd3c3aa,
      roughness: 0.44,
      metalness: 0.08,
      clearcoat: 0.22,
      clearcoatRoughness: 0.52,
    }),
    lavenderPaint: new THREE.MeshPhysicalMaterial({
      color: 0x8b7aa6,
      roughness: 0.35,
      metalness: 0.2,
      clearcoat: 0.62,
      clearcoatRoughness: 0.27,
      envMapIntensity: 0.9,
    }),
    lavenderDark: standard({ color: 0x77698d, roughness: 0.48, metalness: 0.12 }),
    lavenderPale: standard({ color: 0xb4a6c6, roughness: 0.46, metalness: 0.06 }),
    lilacMetal: new THREE.MeshPhysicalMaterial({
      color: 0x9f93b8,
      metalness: 0.72,
      roughness: 0.28,
      clearcoat: 0.2,
    }),
    champagne: new THREE.MeshStandardMaterial({
      color: 0xc7af84,
      metalness: 0.82,
      roughness: 0.28,
    }),
    goldBright: new THREE.MeshStandardMaterial({
      color: 0xe0c798,
      metalness: 0.85,
      roughness: 0.2,
    }),
    busGlass: new THREE.MeshPhysicalMaterial({
      color: 0xadbbc9,
      metalness: 0.1,
      roughness: 0.07,
      transparent: true,
      opacity: 0.32,
      transmission: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.7,
      clearcoat: 1,
      clearcoatRoughness: 0.06,
    }),
    busGlassTint: new THREE.MeshPhysicalMaterial({
      color: 0x9fa9c2,
      metalness: 0.08,
      roughness: 0.12,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.2,
    }),
    shelterGlass: new THREE.MeshPhysicalMaterial({
      color: 0xd7e2df,
      metalness: 0.03,
      roughness: 0.16,
      transparent: true,
      opacity: 0.14,
      side: THREE.DoubleSide,
      depthWrite: false,
      envMapIntensity: 1.1,
    }),
    glassReflect: new THREE.MeshBasicMaterial({
      color: 0xe7f0f5,
      transparent: true,
      opacity: 0.075,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      toneMapped: false,
    }),
    busInterior: standard({ color: 0x292430, roughness: 0.9 }),
    busFloor: standard({ color: 0x473c39, roughness: 0.84 }),
    seatFabric: new THREE.MeshStandardMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.015,
    }),
    chrome: new THREE.MeshStandardMaterial({
      color: 0xcfd2d4,
      roughness: 0.22,
      metalness: 0.92,
    }),
    darkChrome: new THREE.MeshStandardMaterial({
      color: 0x5d5e67,
      roughness: 0.32,
      metalness: 0.8,
    }),
    tyre: standard({ color: 0x242329, roughness: 0.92 }),
    tyreSide: standard({ color: 0x2f2d33, roughness: 0.86 }),
    hub: standard({ color: 0xc0b39f, roughness: 0.38, metalness: 0.65 }),
    lampMetal: standard({ color: 0x3c3b40, roughness: 0.5, metalness: 0.66 }),
    benchWood: standard({ color: 0x7c5f47, roughness: 0.7, metalness: 0.02 }),
    benchWoodLight: standard({ color: 0x977659, roughness: 0.68 }),
    terracotta: standard({ color: 0x9c7259, roughness: 0.88 }),
    ceramic: standard({ color: 0xd8cfbc, roughness: 0.45 }),
    foliage: standard({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
    leaf: standard({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0,
      side: THREE.DoubleSide,
    }),
    flower: new THREE.MeshPhysicalMaterial({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.58,
      metalness: 0.03,
      sheen: 0.4,
      sheenRoughness: 0.7,
      sheenColor: new THREE.Color(0xe4c6f1),
      side: THREE.DoubleSide,
      clearcoat: 0.16,
      clearcoatRoughness: 0.62,
    }),
    orchid: standard({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.5,
      metalness: 0.02,
      side: THREE.DoubleSide,
    }),
    petal: standard({
      vertexColors: true,
      color: 0xffffff,
      roughness: 0.72,
      metalness: 0.01,
      side: THREE.DoubleSide,
    }),
    stem: standard({ color: 0x6f7660, roughness: 0.85 }),
    stemDark: standard({ color: 0x4d5142, roughness: 0.9 }),
    paper: standard({ map: tex.paper, color: 0xd8ccb8, roughness: 0.92 }),
    newsprint: standard({ map: tex.newsprint, color: 0xfffbf1, roughness: 0.94 }),
    posterFrame: new THREE.MeshStandardMaterial({
      color: 0x776f73,
      roughness: 0.42,
      metalness: 0.32,
    }),
    adPanel: new THREE.MeshPhysicalMaterial({
      color: 0x93899f,
      roughness: 0.55,
      metalness: 0.06,
      clearcoat: 0.18,
      clearcoatRoughness: 0.55,
    }),
    roofUnderside: standard({ color: 0xd9d0c2, roughness: 0.5, metalness: 0.08 }),
    fabric: standard({ color: 0xe9dccb, roughness: 0.9 }),
    soil: standard({ color: 0x3f342d, roughness: 1 }),
  };

  // Emissives that can be boosted for the flower-night mode.
  M.busInteriorGlow = new THREE.MeshStandardMaterial({
    color: 0xffdcae,
    emissive: 0xffb568,
    emissiveIntensity: 0.6,
    roughness: 0.5,
    toneMapped: true,
  });
  M.shelterGlow = new THREE.MeshStandardMaterial({
    color: 0xffe4bc,
    emissive: 0xffbd7e,
    emissiveIntensity: 0.1,
    roughness: 0.45,
  });
  M.lampGlow = new THREE.MeshStandardMaterial({
    color: 0xffe3b3,
    emissive: 0xffc681,
    emissiveIntensity: 0.1,
    roughness: 0.32,
    toneMapped: true,
  });
  M.windowGlow = new THREE.MeshBasicMaterial({
    color: 0xffb66f,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });

  return M;
}
