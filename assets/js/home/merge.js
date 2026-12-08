// Fewer draw calls: the plain meshes of a static group that share one material are welded into a single mesh.
// Only meshes that never move, have one material and are not instanced are merged; the rest is left as it is.
import * as THREE from 'three';

const ATTRS = ['position', 'normal', 'uv'];

export function mergeStatic(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert();
  const byMat = new Map();
  for (const o of [...root.children]) {
    if (!o.isMesh || o.isInstancedMesh || Array.isArray(o.material) || o.userData.keep || o.children.length) continue;
    const key = `${o.material.uuid}|${o.layers.mask}|${o.renderOrder}|${o.castShadow}|${o.receiveShadow}`;
    if (!byMat.has(key)) byMat.set(key, []);
    byMat.get(key).push(o);
  }
  const m = new THREE.Matrix4();
  let merged = 0;
  for (const list of byMat.values()) {
    if (list.length < 2) continue;
    const parts = list.map((o) => {
      let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      for (const name of Object.keys(g.attributes)) if (!ATTRS.includes(name)) g.deleteAttribute(name);
      if (!g.attributes.normal) g.computeVertexNormals();
      m.multiplyMatrices(inv, o.matrixWorld);
      g.applyMatrix4(m);
      return g;
    });
    const hasUv = parts.every((g) => g.attributes.uv);
    const n = parts.reduce((s, g) => s + g.attributes.position.count, 0);
    const out = new THREE.BufferGeometry();
    for (const name of hasUv ? ATTRS : ATTRS.slice(0, 2)) {
      const size = name === 'uv' ? 2 : 3;
      const arr = new Float32Array(n * size);
      let off = 0;
      for (const g of parts) {
        arr.set(g.attributes[name].array, off);
        off += g.attributes[name].array.length;
      }
      out.setAttribute(name, new THREE.BufferAttribute(arr, size));
    }
    out.computeBoundingSphere();
    const first = list[0];
    const mesh = new THREE.Mesh(out, first.material);
    mesh.layers.mask = first.layers.mask;
    mesh.renderOrder = first.renderOrder;
    mesh.castShadow = first.castShadow;
    mesh.receiveShadow = first.receiveShadow;
    mesh.matrixAutoUpdate = false;
    Object.assign(mesh.userData, first.userData);
    for (const o of list) root.remove(o); // geometries may be shared with other meshes: not disposed here
    root.add(mesh);
    merged += list.length - 1;
  }
  return merged;
}
