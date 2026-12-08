// Camera look: the scene is rendered into an HDR target, then
//   bloom   → bright lights (neon, LED strips, downlights) spill a soft glow (dual-filter blur chain)
//   focus   → in front of a shelf, everything away from it goes soft, like a shallow depth of field
//   grade   → a touch of contrast and warmth, a vignette and very fine film grain
// and finally ACES tone mapping and sRGB, as the renderer would do on its own.
import * as THREE from 'three';

const VERT = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const DOWN = /* glsl */ `
  uniform sampler2D tSrc;
  uniform vec2 uTexel;
  uniform float uThreshold;
  uniform bool uPrefilter;
  varying vec2 vUv;
  vec3 s(vec2 o) { return texture2D(tSrc, vUv + o * uTexel).rgb; }
  void main() {
    vec3 c = s(vec2(0.0)) * 4.0 + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0));
    c /= 8.0;
    if (uPrefilter) {
      float br = max(c.r, max(c.g, c.b));
      float soft = clamp(br - uThreshold + 0.4, 0.0, 0.8);
      soft = soft * soft / 3.2;
      c *= max(soft, br - uThreshold) / max(br, 1e-4);
    }
    gl_FragColor = vec4(min(c, vec3(40.0)), 1.0);
  }`;

const UP = /* glsl */ `
  uniform sampler2D tSrc;
  uniform sampler2D tAdd;
  uniform vec2 uTexel;
  varying vec2 vUv;
  vec3 s(vec2 o) { return texture2D(tSrc, vUv + o * uTexel).rgb; }
  void main() {
    vec3 c = s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0)) + s(vec2(0.0, -2.0)) + s(vec2(0.0, 2.0))
           + 2.0 * (s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0)) + s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)));
    gl_FragColor = vec4(c / 12.0 + texture2D(tAdd, vUv).rgb, 1.0);
  }`;

const FINAL = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform sampler2D tSoft;
  uniform float uBloom, uDof, uTime, uAspect;
  uniform vec4 uFocus; // centre xy, radii zw (uv units)
  varying vec2 vUv;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }

  void main() {
    vec3 c = texture2D(tScene, vUv).rgb;
    if (uDof > 0.001) {
      vec2 d = (vUv - uFocus.xy) / uFocus.zw;
      float m = smoothstep(0.75, 1.35, length(d)) * uDof;
      c = mix(c, texture2D(tSoft, vUv).rgb, m);
    }
    c += texture2D(tBloom, vUv).rgb * uBloom;

    // grade: gentle contrast, a whisper of warmth in the shadows, as daylight interiors photograph
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = mix(vec3(l), c, 1.05);
    c *= mix(vec3(1.03, 0.99, 0.97), vec3(1.0), smoothstep(0.0, 0.5, l));
    // vignette
    vec2 v = (vUv - 0.5) * vec2(uAspect, 1.0);
    c *= mix(1.0, 0.86, smoothstep(0.5, 1.2, length(v)));

    gl_FragColor = vec4(c, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    // grain after tone mapping, so it stays fine and even
    gl_FragColor.rgb += (hash(vUv * 1000.0 + uTime) - 0.5) * 0.014;
  }`;

export function createPost(renderer) {
  const LEVELS = 5;
  const hdr = { type: THREE.HalfFloatType, depthBuffer: false };
  const sceneRT = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, samples: 4 });
  const down = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(2, 2, hdr));
  const up = Array.from({ length: LEVELS - 1 }, () => new THREE.WebGLRenderTarget(2, 2, hdr));
  const soft = [new THREE.WebGLRenderTarget(2, 2, hdr), new THREE.WebGLRenderTarget(2, 2, hdr)];

  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const qs = new THREE.Scene();
  qs.add(quad);

  const downMat = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThreshold: { value: 1.25 }, uPrefilter: { value: false } },
    vertexShader: VERT,
    fragmentShader: DOWN,
    depthTest: false,
    depthWrite: false,
  });
  const upMat = new THREE.ShaderMaterial({
    uniforms: { tSrc: { value: null }, tAdd: { value: null }, uTexel: { value: new THREE.Vector2() } },
    vertexShader: VERT,
    fragmentShader: UP,
    depthTest: false,
    depthWrite: false,
  });
  const finalMat = new THREE.ShaderMaterial({
    uniforms: {
      tScene: { value: sceneRT.texture },
      tBloom: { value: null },
      tSoft: { value: soft[1].texture },
      uBloom: { value: 0.14 },
      uDof: { value: 0 },
      uTime: { value: 0 },
      uAspect: { value: 1 },
      uFocus: { value: new THREE.Vector4(0.5, 0.5, 0.4, 0.5) },
    },
    vertexShader: VERT,
    fragmentShader: FINAL,
    depthTest: false,
    depthWrite: false,
  });

  const pass = (mat, target) => {
    quad.material = mat;
    renderer.setRenderTarget(target);
    renderer.render(qs, cam);
  };
  const sizes = [];

  // lite: no bloom, only the grade and tone mapping. A slow machine switches to it instead of drawing straight to the
  // screen, because the scene's shaders are compiled for this render target: leaving it would compile them all again.
  const black = new THREE.DataTexture(new Uint8Array(4), 1, 1);
  black.needsUpdate = true;

  return {
    uniforms: finalMat.uniforms,
    target: sceneRT,
    /** Starts compiling the post shaders alongside the scene's, instead of one by one on the first frame. */
    prepare() {
      const prev = renderer.getRenderTarget();
      const waits = [
        [downMat, down[0]],
        [upMat, up[0]],
        [finalMat, null],
      ].map(([mat, target]) => {
        quad.material = mat;
        renderer.setRenderTarget(target);
        return renderer.compileAsync(qs, cam);
      });
      renderer.setRenderTarget(prev);
      return waits;
    },
    setSize(w, h, pr) {
      const W = Math.round(w * pr);
      const H = Math.round(h * pr);
      sceneRT.setSize(W, H);
      sizes.length = 0;
      let sw = W;
      let sh = H;
      for (let i = 0; i < LEVELS; i++) {
        sw = Math.max(2, Math.round(sw / 2));
        sh = Math.max(2, Math.round(sh / 2));
        sizes.push([sw, sh]);
        down[i].setSize(sw, sh);
        if (i < LEVELS - 1) up[i].setSize(sw, sh);
      }
      soft[0].setSize(sizes[0][0], sizes[0][1]);
      soft[1].setSize(sizes[1][0], sizes[1][1]);
      finalMat.uniforms.uAspect.value = w / h;
    },
    render(scene, camera, time, lite = false) {
      renderer.setRenderTarget(sceneRT);
      renderer.render(scene, camera);

      if (lite) finalMat.uniforms.tBloom.value = black;
      else {
        // bloom chain: threshold on the way down, add back on the way up
        let src = sceneRT;
        let srcSize = [sceneRT.width, sceneRT.height];
        for (let i = 0; i < LEVELS; i++) {
          downMat.uniforms.tSrc.value = src.texture;
          downMat.uniforms.uTexel.value.set(1 / srcSize[0], 1 / srcSize[1]);
          downMat.uniforms.uPrefilter.value = i === 0;
          pass(downMat, down[i]);
          src = down[i];
          srcSize = sizes[i];
        }
        let low = down[LEVELS - 1];
        for (let i = LEVELS - 2; i >= 0; i--) {
          upMat.uniforms.tSrc.value = low.texture;
          upMat.uniforms.tAdd.value = down[i].texture;
          upMat.uniforms.uTexel.value.set(1 / sizes[i + 1][0], 1 / sizes[i + 1][1]);
          pass(upMat, up[i]);
          low = up[i];
        }
        finalMat.uniforms.tBloom.value = up[0].texture;
      }

      // soft copy of the frame for the focus blur (only while it is used)
      if (finalMat.uniforms.uDof.value > 0.001) {
        downMat.uniforms.uPrefilter.value = false;
        downMat.uniforms.tSrc.value = sceneRT.texture;
        downMat.uniforms.uTexel.value.set(1 / sceneRT.width, 1 / sceneRT.height);
        pass(downMat, soft[0]);
        downMat.uniforms.tSrc.value = soft[0].texture;
        downMat.uniforms.uTexel.value.set(2 / sizes[0][0], 2 / sizes[0][1]);
        pass(downMat, soft[1]);
      }

      finalMat.uniforms.uTime.value = time % 100;
      pass(finalMat, null);
    },
  };
}
