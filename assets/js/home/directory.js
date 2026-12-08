// Store directory: the first thing you see once the curtain opens. All twelve categories are on it, so a visitor
// can pick one straight away. Two arrangements of the same pieces:
//   wide  → three tall frosted boards with gold frames, one in front of each aisle, four tiles stacked on each
//   stack → (portrait phones) the three boards become strips stacked into one tower, four tiles side by side
// Tiles are 3D (glass panel + turning product), their names and click targets are real HTML buttons laid over them.
import * as THREE from 'three';
import { buildObject } from '../shared/three/objects.js';
import { tileTexture } from './textures.js';
import { DIM } from './hall.js';

// transmission needs an extra render pass of the whole store: the little icons use plain see-through glass instead
const cheap = new Map();
function cheapen(obj) {
  obj.traverse((o) => {
    if (!o.material || !(o.material.transmission > 0)) return;
    const src = o.material;
    if (!cheap.has(src.uuid)) {
      const m = src.clone();
      m.transmission = 0;
      m.transparent = true;
      m.opacity = 0.5;
      m.depthWrite = false;
      cheap.set(src.uuid, m);
    }
    o.material = cheap.get(src.uuid);
  });
  return obj;
}

export function createDirectory({ catalog, aisleX, layer, onPick, onHover }) {
  const group = new THREE.Group();
  const zT = DIM.zT;
  const glassMat = new THREE.MeshStandardMaterial({ color: '#fff7f9', roughness: 0.2, metalness: 0, transparent: true, opacity: 0.78, depthWrite: false });
  const frameMat = new THREE.MeshStandardMaterial({ color: '#e6c27a', roughness: 0.25, metalness: 1 });
  const baseMat = new THREE.MeshStandardMaterial({ color: '#f5efea', roughness: 0.25, metalness: 0 });
  const rodMat = frameMat;
  const texWide = tileTexture(2.7);
  const texSquare = tileTexture(0.88);
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const unitPlane = new THREE.PlaneGeometry(1, 1);

  const boards = catalog.groups.map((grp, g) => {
    const b = { grp, g, root: new THREE.Group(), lit: 0 };
    b.panel = new THREE.Mesh(unitPlane, glassMat);
    b.frame = [0, 1, 2, 3].map(() => new THREE.Mesh(unitBox, frameMat));
    b.base = new THREE.Mesh(unitBox, baseMat);
    b.baseLed = new THREE.Mesh(unitBox, frameMat);
    b.root.add(b.panel, ...b.frame, b.base, b.baseLed);
    group.add(b.root);
    b.title = document.createElement('div');
    b.title.className = 'dir-title';
    b.title.innerHTML = `<strong>${grp.name}</strong><span>${grp.en}</span>`;
    layer.append(b.title);
    return b;
  });
  const rods = [0, 1].map(() => {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 10), rodMat);
    group.add(r);
    return r;
  });

  const tiles = [];
  for (const b of boards)
    b.grp.categories.forEach((cat, i) => {
      const mat = new THREE.MeshBasicMaterial({ map: texWide, transparent: true, depthWrite: false, toneMapped: false });
      const mesh = new THREE.Mesh(unitPlane, mat);
      const icon = cheapen(buildObject(cat.shape, 0.5));
      icon.traverse((o) => (o.userData.noShadow = true));
      const pivot = new THREE.Group();
      pivot.add(icon);
      group.add(mesh, pivot);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tile-btn';
      btn.dataset.cat = cat.id;
      btn.innerHTML = `<span class="tile-name">${cat.name}</span>`;
      btn.setAttribute('aria-label', `${cat.name}، ${b.grp.name}`);
      layer.append(btn);
      const t = { cat, grp: b.grp, i, board: b, mesh, mat, pivot, icon, btn, x: 0, y: 0, w: 1, h: 1, hover: 0, show: 0, spin: Math.random() * 6 };
      btn.addEventListener('pointerenter', () => onHover?.(t));
      btn.addEventListener('pointerleave', () => onHover?.(null));
      btn.addEventListener('focus', () => onHover?.(t));
      btn.addEventListener('blur', () => onHover?.(null));
      btn.addEventListener('click', (e) => onPick?.(t, e));
      tiles.push(t);
    });

  let mode = 'wide';
  const setBox = (m, x, y, z, w, h, d) => {
    m.position.set(x, y, z);
    m.scale.set(w, h, d);
  };
  const frameAround = (b, cx, cy, w, h) => {
    const t = 0.025;
    setBox(b.frame[0], cx, cy + h / 2, zT, w + t, t, t);
    setBox(b.frame[1], cx, cy - h / 2, zT, w + t, t, t);
    setBox(b.frame[2], cx - w / 2, cy, zT, t, h, t);
    setBox(b.frame[3], cx + w / 2, cy, zT, t, h, t);
  };

  /** Arranges boards and tiles; returns the world-space rectangle the camera has to frame. */
  function layout(next) {
    mode = next;
    layer.dataset.layout = mode;
    glassMat.opacity = mode === 'wide' ? 0.78 : 0.9;
    if (mode === 'wide') {
      const W = 2.3, pad = 0.16, titleH = 0.72, tw = 2.0, th = 0.74, gap = 0.1, y0 = 0.28;
      const H = pad * 2 + titleH + 4 * th + 3 * gap;
      for (const b of boards) {
        const cx = aisleX(b.g);
        const cy = y0 + H / 2;
        setBox(b.panel, cx, cy, zT - 0.02, W, H, 1);
        frameAround(b, cx, cy, W, H);
        b.base.visible = b.baseLed.visible = true;
        setBox(b.base, cx, y0 / 2, zT, W + 0.3, y0, 0.7);
        setBox(b.baseLed, cx, 0.012, zT + 0.36, W + 0.3, 0.012, 0.012);
        b.titleAt = new THREE.Vector3(cx, y0 + H - pad - titleH / 2, zT);
        b.grp.categories.forEach((_, i) => {
          const t = tiles.find((x) => x.board === b && x.i === i);
          Object.assign(t, { x: cx, y: y0 + H - pad - titleH - th / 2 - i * (th + gap), w: tw, h: th });
          t.iconAt = new THREE.Vector3(cx + tw / 2 - 0.36, t.y, zT + 0.2);
        });
      }
      rods.forEach((r) => (r.visible = false));
      for (const t of tiles) t.mat.map = texWide;
      return { x0: -DIM.A - 1.3, x1: DIM.A + 1.3, y0: 0, y1: y0 + H + 0.1 };
    }
    // stack
    const pad = 0.12, titleH = 0.52, tw = 0.95, th = 1.08, gap = 0.09, sgap = 0.07, y0 = 0.3;
    const W = pad * 2 + 4 * tw + 3 * gap;
    const SH = pad * 2 + titleH + th;
    boards.forEach((b) => {
      const top = y0 + 3 * SH + 2 * sgap - b.g * (SH + sgap);
      const cy = top - SH / 2;
      setBox(b.panel, 0, cy, zT - 0.02, W, SH, 1);
      frameAround(b, 0, cy, W, SH);
      b.base.visible = b.baseLed.visible = b.g === 2;
      setBox(b.base, 0, y0 / 2, zT, W + 0.3, y0, 0.7);
      setBox(b.baseLed, 0, 0.012, zT + 0.36, W + 0.3, 0.012, 0.012);
      b.titleAt = new THREE.Vector3(0, top - pad - titleH / 2, zT);
      b.grp.categories.forEach((_, i) => {
        const t = tiles.find((x) => x.board === b && x.i === i);
        Object.assign(t, { x: W / 2 - pad - tw / 2 - i * (tw + gap), y: top - pad - titleH - th / 2, w: tw, h: th });
        t.iconAt = new THREE.Vector3(t.x, t.y + 0.16, zT + 0.2);
      });
    });
    const H = 3 * SH + 2 * sgap;
    rods.forEach((r, i) => {
      r.visible = true;
      r.position.set((i ? 1 : -1) * (W / 2 + 0.06), y0 + H / 2, zT - 0.05);
      r.scale.set(1, H + y0, 1);
    });
    for (const t of tiles) t.mat.map = texSquare;
    return { x0: -W / 2 - 0.15, x1: W / 2 + 0.15, y0: 0, y1: y0 + H + 0.08 };
  }

  const v = new THREE.Vector3();
  const v2 = new THREE.Vector3();
  const project = (p, cam, w, h) => {
    v.copy(p).project(cam);
    return [(v.x * 0.5 + 0.5) * w, (-v.y * 0.5 + 0.5) * h, v.z];
  };
  let lastFs = 0;
  let lastW = 0;

  return {
    group,
    tiles,
    layout,
    get mode() {
      return mode;
    },
    tileOf: (catId) => tiles.find((t) => t.cat.id === catId),
    /** dt, time, camera, viewport, hovered tile, overall visibility 0..1 */
    update(dt, time, cam, w, h, hovered, visible) {
      for (const b of boards) {
        const [x, y] = project(b.titleAt, cam, w, h);
        b.title.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;
      }
      for (const t of tiles) {
        t.hover += ((t === hovered ? 1 : 0) - t.hover) * Math.min(1, dt * 10);
        const s = t.show * (1 + 0.04 * t.hover);
        t.mesh.position.set(t.x, t.y, zT + 0.01 + 0.06 * t.hover);
        t.mesh.scale.set(t.w * Math.max(s, 0.001), t.h * Math.max(s, 0.001), 1);
        t.mat.color.setRGB(1, 1 - 0.12 * t.hover, 1 - 0.05 * t.hover).multiplyScalar(0.96);
        t.mat.opacity = Math.min(1, t.show);
        t.spin += dt * (0.5 + 2.2 * t.hover);
        t.pivot.position.copy(t.iconAt);
        t.pivot.position.z += 0.12 * t.hover;
        t.pivot.scale.setScalar(Math.max(0.001, t.show * (1 + 0.18 * t.hover)));
        t.icon.rotation.y = t.spin;
        t.icon.position.y = Math.sin(time * 1.3 + t.spin * 0.2) * 0.02;

        // the HTML button covers the tile exactly
        v2.set(t.x - t.w / 2, t.y + t.h / 2, zT);
        const [ax, ay] = project(v2, cam, w, h);
        v2.set(t.x + t.w / 2, t.y - t.h / 2, zT);
        const [bx, by] = project(v2, cam, w, h);
        const st = t.btn.style;
        st.transform = `translate(${ax}px, ${ay}px)`;
        st.width = `${bx - ax}px`;
        st.height = `${by - ay}px`;
        t.btn.tabIndex = visible > 0.5 ? 0 : -1;
      }
      // label size follows the tile size on screen
      const t0 = tiles[0];
      const px = Math.abs(parseFloat(t0.btn.style.height));
      const pw = Math.round(Math.abs(parseFloat(t0.btn.style.width)));
      const fs = Math.round(Math.min(22, Math.max(11, px * (mode === 'wide' ? 0.2 : 0.13))));
      if (fs !== lastFs || pw !== lastW) {
        layer.style.setProperty('--tile-fs', `${fs}px`);
        layer.style.setProperty('--tile-w', `${pw}px`);
        layer.style.setProperty('--tile-h', `${Math.round(px)}px`);
        lastFs = fs;
        lastW = pw;
      }
      layer.style.opacity = visible;
      layer.style.visibility = visible > 0.01 ? 'visible' : 'hidden';
    },
  };
}
