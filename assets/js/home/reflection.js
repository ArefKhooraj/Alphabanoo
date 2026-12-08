// Polished-stone floor: the hall is rendered once more from a camera mirrored under the floor, into a small
// render target with mipmaps, and the floor shader adds that image back, softened (blurred) and stronger at grazing
// angles — the way real polished stone reflects. Objects on layer 1 (the shelf stock) are left out of this pass.
import * as THREE from 'three';

export function createFloorReflection({ renderer, scene, floor, scale = 0.5, strength = 0.55, blur = 2.2 }) {
  const rt = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  rt.texture.generateMipmaps = true;
  rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const cam = new THREE.PerspectiveCamera();
  cam.layers.set(0);
  const textureMatrix = new THREE.Matrix4();
  const uniforms = { uRefl: { value: rt.texture }, uTexMat: { value: textureMatrix }, uStrength: { value: strength }, uBlur: { value: blur } };

  const mat = floor.material;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform mat4 uTexMat;\nvarying vec4 vReflUv;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvReflUv = uTexMat * vec4(position, 1.0);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uRefl;\nuniform float uStrength, uBlur;\nvarying vec4 vReflUv;')
      .replace(
        '#include <opaque_fragment>',
        `vec2 ruv = vReflUv.xy / vReflUv.w;
        // a little wobble from the stone's surface, blur from its polish
        float grain = (diffuseColor.r + diffuseColor.g) * 6.0;
        ruv += vec2(sin(grain * 40.0), cos(grain * 37.0)) * 0.0015;
        vec3 refl = textureLod(uRefl, ruv, uBlur).rgb * 0.55 + textureLod(uRefl, ruv, uBlur + 1.6).rgb * 0.45;
        float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0);
        float fres = mix(0.22, 1.0, pow(1.0 - ndv, 3.0));
        outgoingLight += refl * uStrength * fres;
        #include <opaque_fragment>`,
      );
  };
  mat.customProgramCacheKey = () => 'floor-reflection';
  mat.needsUpdate = true;

  const normal = new THREE.Vector3(0, 1, 0);
  const planePos = new THREE.Vector3();
  const camPos = new THREE.Vector3();
  const rot = new THREE.Matrix4();
  const look = new THREE.Vector3();
  const target = new THREE.Vector3();
  const view = new THREE.Vector3();
  const plane = new THREE.Plane();
  const clip = new THREE.Vector4();
  const q = new THREE.Vector4();

  return {
    uniforms,
    target: rt,
    setSize(w, h) {
      rt.setSize(Math.max(2, Math.round(w * scale)), Math.max(2, Math.round(h * scale)));
    },
    /** Render the mirrored view. Call before the main render. */
    update(camera) {
      floor.updateMatrixWorld();
      planePos.setFromMatrixPosition(floor.matrixWorld);
      camPos.setFromMatrixPosition(camera.matrixWorld);
      view.subVectors(planePos, camPos);
      if (view.dot(normal) > 0) return; // camera below the floor
      view.reflect(normal).negate().add(planePos);
      rot.extractRotation(camera.matrixWorld);
      look.set(0, 0, -1).applyMatrix4(rot).add(camPos);
      target.subVectors(planePos, look).reflect(normal).negate().add(planePos);
      cam.position.copy(view);
      cam.up.set(0, 1, 0).applyMatrix4(rot).reflect(normal);
      cam.lookAt(target);
      cam.far = camera.far;
      cam.updateMatrixWorld();
      cam.projectionMatrix.copy(camera.projectionMatrix);

      textureMatrix.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
      textureMatrix.multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(floor.matrixWorld);

      // oblique near plane: nothing under the floor ends up in the reflection
      plane.setFromNormalAndCoplanarPoint(normal, planePos).applyMatrix4(cam.matrixWorldInverse);
      clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant);
      const e = cam.projectionMatrix.elements;
      q.x = (Math.sign(clip.x) + e[8]) / e[0];
      q.y = (Math.sign(clip.y) + e[9]) / e[5];
      q.z = -1;
      q.w = (1 + e[10]) / e[14];
      clip.multiplyScalar(2 / clip.dot(q));
      e[2] = clip.x;
      e[6] = clip.y;
      e[10] = clip.z + 1 - 0.003;
      e[14] = clip.w;

      const prevTarget = renderer.getRenderTarget();
      const prevXr = renderer.xr.enabled;
      renderer.xr.enabled = false;
      floor.visible = false;
      renderer.setRenderTarget(rt);
      renderer.clear();
      renderer.render(scene, cam);
      floor.visible = true;
      renderer.xr.enabled = prevXr;
      renderer.setRenderTarget(prevTarget);
    },
  };
}
