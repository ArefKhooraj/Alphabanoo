// Fewer shader programs. three.js builds one program per combination of features a material uses: "has a colour
// map", "has an emissive map"… so walls with a texture, gold without one and a poster with a glowing picture are
// three programs, though the shading is the same. Each program is compiled once at the start, and on a modest GPU
// that is ~0.2 s apiece (all of them one after another in Firefox). Giving every plain MeshStandardMaterial both maps
// — a 1×1 white texture where it has none, which changes nothing (colour × white = colour, black emissive × white =
// black) — leaves one program for all of them (one more for instanced meshes, one for see-through ones).
import * as THREE from 'three';

const WHITE = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1);
WHITE.colorSpace = THREE.SRGBColorSpace;
WHITE.needsUpdate = true;
WHITE.dispose = () => {}; // shared by everything: a part of the scene being freed must not take it along

const plain = (m) =>
  m.isMeshStandardMaterial &&
  !m.isMeshPhysicalMaterial &&
  // a material with its own shader changes (onBeforeCompile) is its own program anyway
  !Object.prototype.hasOwnProperty.call(m, 'onBeforeCompile') &&
  !Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey');

/** Call on everything before the shaders are compiled (and on anything added later). */
export function shareShaders(root) {
  root.traverse((o) => {
    if (!o.material) return;
    for (const m of [].concat(o.material)) {
      if (!plain(m) || (m.map && m.emissiveMap)) continue;
      m.map ||= WHITE;
      m.emissiveMap ||= WHITE;
      m.needsUpdate = true;
    }
  });
}
