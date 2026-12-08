import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Merge every static, opaque mesh sharing both material and shadow flags
 * into a single draw call. Instanced blossoms, transparent glass, signs
 * and the invisible raycast targets are deliberately left alone.
 */
export function mergeStaticOpaqueMeshes(scene) {
  scene.updateMatrixWorld(true);
  const buckets = new Map();
  scene.traverse((obj) => {
    if (!obj.isMesh || obj.isInstancedMesh || obj.isSkinnedMesh) return;
    if (obj.userData?.noMerge) return;
    if (!obj.visible) return;
    const mat = obj.material;
    if (!mat || Array.isArray(mat)) return;
    if (mat.transparent || mat.depthWrite === false || mat.opacity < 1) return;
    if (obj.renderOrder !== 0) return;
    // Custom render hooks / vertex-coloured non-instanced objects are
    // rare enough here that leaving them alone is safer.
    if (mat.vertexColors) return;
    const key = `${mat.uuid}|${obj.castShadow ? 1 : 0}|${obj.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      bucket = {
        material: mat,
        castShadow: obj.castShadow,
        receiveShadow: obj.receiveShadow,
        meshes: [],
      };
      buckets.set(key, bucket);
    }
    bucket.meshes.push(obj);
  });

  let mergedCount = 0;
  let sourceCount = 0;
  for (const bucket of buckets.values()) {
    if (bucket.meshes.length < 2) continue;
    const geometries = [];
    for (const mesh of bucket.meshes) {
      mesh.updateWorldMatrix(true, false);
      let g = mesh.geometry.clone();
      g.applyMatrix4(mesh.matrixWorld);
      if (g.index) {
        const non = g.toNonIndexed();
        g.dispose();
        g = non;
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) {
        const count = g.attributes.position.count;
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(count * 2), 2));
      }
      // mergeGeometries requires a uniform attribute set
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv') {
          g.deleteAttribute(name);
        }
      }
      g.clearGroups();
      geometries.push(g);
    }
    const merged = mergeGeometries(geometries, false);
    if (!merged) continue;
    merged.computeBoundingSphere();
    merged.computeBoundingBox();
    const mesh = new THREE.Mesh(merged, bucket.material);
    mesh.castShadow = bucket.castShadow;
    mesh.receiveShadow = bucket.receiveShadow;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    scene.add(mesh);
    mesh.updateMatrixWorld(true);
    for (const source of bucket.meshes) {
      source.parent?.remove(source);
    }
    mergedCount++;
    sourceCount += bucket.meshes.length;
  }
  return { mergedCount, sourceCount };
}
