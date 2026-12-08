// Yalda night decor: pomegranates, candles, a watermelon slice, a Divan of Hafez and gift boxes — and
// pomegranates hanging on gold threads over the entrance.
import * as THREE from 'three';
import { glowTexture } from './textures.js';

const FONT = 'Vazirmatn, Tahoma, sans-serif';
const skin = new THREE.MeshStandardMaterial({ color: '#a3122c', roughness: 0.32, metalness: 0.05 });
const calyx = new THREE.MeshStandardMaterial({ color: '#5e0a1a', roughness: 0.6 });
const gold = new THREE.MeshStandardMaterial({ color: '#e6c27a', roughness: 0.25, metalness: 1 });
const wax = new THREE.MeshStandardMaterial({ color: '#f6ecd9', roughness: 0.55 });
let glow;

export function pomegranate(r = 0.07) {
  const g = new THREE.Group();
  const ball = new THREE.Mesh(new THREE.SphereGeometry(r, 22, 16), skin);
  ball.scale.set(1, 0.92, 1);
  ball.position.y = r * 0.92;
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.34, r * 0.2, r * 0.32, 6, 1, true), calyx);
  crown.position.y = r * 1.92;
  g.add(ball, crown);
  return g;
}

/** A pillar candle with a flickering flame; returns the group and its flame for update(). */
export function candle(h = 0.14, r = 0.035) {
  glow ??= glowTexture();
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 18), wax);
  body.position.y = h / 2;
  const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffc56b', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
  flame.scale.set(0.035, 0.06, 1);
  flame.position.y = h + 0.03;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ff9a3c', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.45 }));
  halo.scale.setScalar(0.26);
  halo.position.y = h + 0.03;
  g.add(body, flame, halo);
  g.userData.flame = { flame, halo, seed: Math.random() * 10 };
  return g;
}

export function flicker(c, t) {
  const { flame, halo, seed } = c.userData.flame;
  const f = 0.85 + 0.15 * Math.sin(t * 13 + seed) * Math.sin(t * 7.3 + seed * 2);
  flame.scale.set(0.035 * (0.9 + 0.1 * f), 0.06 * f, 1);
  halo.material.opacity = 0.35 + 0.12 * f;
}

function fleshTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  // the shape is a half disc: rind along the arc, red flesh, a row of black seeds
  ctx.fillStyle = '#2f6b2a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.save();
  ctx.translate(128, 128);
  ctx.scale(1, -1);
  ctx.fillStyle = '#e9f2d8';
  ctx.beginPath();
  ctx.arc(0, 0, 120, 0, Math.PI);
  ctx.fill();
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 112);
  g.addColorStop(0, '#ff3b4f');
  g.addColorStop(1, '#e0243a');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#1b1012';
  for (let i = 0; i < 9; i++) {
    const a = 0.25 + (i / 8) * (Math.PI - 0.5);
    ctx.beginPath();
    ctx.ellipse(Math.cos(a) * 66, Math.sin(a) * 66, 3.5, 6, a - Math.PI / 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function watermelonSlice(r = 0.13) {
  const shape = new THREE.Shape();
  shape.moveTo(-r, 0);
  shape.absarc(0, 0, r, Math.PI, 0, true);
  shape.lineTo(-r, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.045, bevelEnabled: false, curveSegments: 28 });
  geo.translate(0, 0, -0.0225);
  const map = fleshTexture();
  map.repeat.set(1 / (2 * r), 1 / r);
  map.offset.set(0.5, 0);
  const m = new THREE.Mesh(geo, [new THREE.MeshStandardMaterial({ map, roughness: 0.45 }), new THREE.MeshStandardMaterial({ color: '#2f6b2a', roughness: 0.5 })]);
  return m;
}

export function hafezBook() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 368;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#5a0d1c';
  ctx.fillRect(0, 0, 512, 368);
  ctx.strokeStyle = '#d9b26a';
  ctx.lineWidth = 6;
  ctx.strokeRect(22, 22, 468, 324);
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, 436, 292);
  ctx.beginPath();
  ctx.ellipse(256, 184, 120, 78, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e8c98a';
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 58px ${FONT}`;
  ctx.fillText('دیوان', 256, 160);
  ctx.font = `800 52px ${FONT}`;
  ctx.fillText('حافظ', 256, 222);
  const cover = new THREE.CanvasTexture(c);
  cover.colorSpace = THREE.SRGBColorSpace;
  const leather = new THREE.MeshStandardMaterial({ color: '#5a0d1c', roughness: 0.6 });
  const pages = new THREE.MeshStandardMaterial({ color: '#efe3c8', roughness: 0.8 });
  const top = new THREE.MeshStandardMaterial({ map: cover, roughness: 0.5 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.16), [pages, leather, top, leather, pages, pages]);
  m.position.y = 0.025;
  return m;
}

export function giftBox(w, h, d, color) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color, roughness: 0.45 }));
  box.position.y = h / 2;
  const r1 = new THREE.Mesh(new THREE.BoxGeometry(w + 0.004, h + 0.004, 0.018), gold);
  r1.position.y = h / 2;
  const r2 = new THREE.Mesh(new THREE.BoxGeometry(0.018, h + 0.004, d + 0.004), gold);
  r2.position.y = h / 2;
  g.add(box, r1, r2);
  for (const s of [-1, 1]) {
    const bow = new THREE.Mesh(new THREE.TorusGeometry(0.025, 0.007, 6, 14), gold);
    bow.position.set(s * 0.022, h + 0.018, 0);
    bow.rotation.set(0, Math.PI / 2, s * 0.5);
    g.add(bow);
  }
  return g;
}

/** Pomegranates hanging on gold threads over the entrance. */
export function hangingPomegranates(root, spots) {
  const thread = new THREE.CylinderGeometry(0.004, 0.004, 1, 4);
  for (const [x, y, z, r] of spots) {
    const p = pomegranate(r);
    p.position.set(x, y, z);
    const len = 7.4 - (y + r * 2);
    const t = new THREE.Mesh(thread, gold);
    t.scale.y = len;
    t.position.set(x, y + r * 2 + len / 2, z);
    root.add(p, t);
  }
}
