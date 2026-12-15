import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Draw-call reduction: merges the direct child meshes of a group that share
 * a material (and shadow flags) into one mesh, with each child's transform
 * baked into the geometry. A prize made of 20 little parts (eyes, cheeks,
 * chain beads ...) then costs 2–4 draw calls instead of 20+.
 * The group itself keeps its own transform (it follows a physics body).
 */
export function mergeGroupMeshes(group) {
  const buckets = new Map();
  for (const child of [...group.children]) {
    if (!child.isMesh || child.children.length || child.userData.noMerge) continue;
    const key = `${child.material.uuid}|${child.castShadow ? 1 : 0}|${child.receiveShadow ? 1 : 0}`;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(child);
  }
  for (const meshes of buckets.values()) {
    if (meshes.length < 2) continue;
    const geos = meshes.map((m) => {
      m.updateMatrix();
      let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      g.applyMatrix4(m.matrix);
      // Keep only what the (untextured) materials need so every part merges.
      for (const name of Object.keys(g.attributes)) if (name !== 'position' && name !== 'normal') g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      return g;
    });
    const merged = mergeGeometries(geos, false);
    geos.forEach((g) => g.dispose());
    if (!merged) continue; // incompatible attributes: leave the meshes as they are
    const first = meshes[0];
    const mesh = new THREE.Mesh(merged, first.material);
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    for (const m of meshes) {
      group.remove(m);
      m.geometry.dispose();
    }
    group.add(mesh);
  }
  return group;
}
