// Shelf stock: ~20 product forms (bottles, glass perfumes with liquid inside, polish, lipsticks with a slanted
// bullet, tubes, compacts, boxes…), drawn thousands of times with instancing.
// Every body carries a printed label from a shared high-resolution label atlas. Only the shelves near the camera
// are drawn as real forms; everything farther away is a coloured box (see createStock).
import * as THREE from 'three';

const TAU = Math.PI * 2;

// ---------- detail levels ----------
// seg: around round bodies; q: points per rounded corner (0 = sharp, for the far, light version)
// lo: a few metres away; hi: the bay you stand at; hiLite: the same on phones; hero: a product held up close
const LEVELS = {
  lo: { seg: 8, segB: 8, q: 0 },
  hi: { seg: 16, segB: 16, q: 2 },
  hiLite: { seg: 12, segB: 12, q: 2 },
  hero: { seg: 48, segB: 40, q: 4 },
};
let HI = 'hi';
let ATLAS_SIZE = 2048;

// ---------- geometry helpers ----------
const towards = (p, o, d) => {
  const dx = o[0] - p[0];
  const dy = o[1] - p[1];
  const l = Math.hypot(dx, dy) || 1;
  const k = Math.min(d, l * 0.45) / l;
  return [p[0] + dx * k, p[1] + dy * k];
};

/** Profile [[r, y, round?], …] from the bottom of the axis to the top; `round` softens that corner. */
function rounded(pts, q) {
  if (!q) return pts.map(([r, y]) => [r, y]);
  const out = [];
  pts.forEach(([r, y, rad = 0], i) => {
    const prev = pts[i - 1];
    const next = pts[i + 1];
    if (!rad || !prev || !next) return out.push([r, y]);
    const a = towards([r, y], prev, rad);
    const b = towards([r, y], next, rad);
    for (let k = 0; k <= q; k++) {
      const t = k / q;
      const u = 1 - t;
      out.push([u * u * a[0] + 2 * u * t * r + t * t * b[0], u * u * a[1] + 2 * u * t * y + t * t * b[1]]);
    }
  });
  return out;
}

/**
 * A turned form. n > 2 squares the cross-section (a squircle: 3 = soft, 10 = nearly a box), sz squashes its depth.
 * Keeps each vertex's angle around the axis (phi) for wrapped labels.
 */
function lathe(pts, d, { n = 2, sz = 1, box = false, deform = null } = {}) {
  const prof = rounded(pts, d.q).map(([r, y]) => new THREE.Vector2(Math.max(r, 0), y));
  const g = new THREE.LatheGeometry(prof, box ? d.segB : d.seg, Math.PI); // the seam goes round the back
  const p = g.attributes.position;
  const phi = new Float32Array(p.count);
  const v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const a = Math.atan2(v.x, v.z);
    phi[i] = a;
    if (n !== 2) {
      const f = Math.pow(Math.pow(Math.abs(Math.cos(a)), n) + Math.pow(Math.abs(Math.sin(a)), n), -1 / n);
      v.x *= f;
      v.z *= f;
    }
    v.z *= sz;
    if (deform) deform(v);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.setAttribute('phi', new THREE.BufferAttribute(phi, 1));
  if (n !== 2 || sz !== 1 || deform) g.computeVertexNormals();
  return g;
}

const disc = (r, y0, y1, d, rt = 0.002, o) => lathe([[0, y0], [r, y0, rt * 0.5], [r, y1, rt], [0, y1]], d, o);
const block = (w, h, dz, x, y, z) => new THREE.BoxGeometry(w, h, dz).translate(x, y, z);

/** Flattens parts into one non-indexed geometry with position, normal and phi (99 where no wrap label). */
function merge(geos) {
  const parts = geos.map((g) => (g.index ? g.toNonIndexed() : g));
  const n = parts.reduce((s, g) => s + g.attributes.position.count, 0);
  const pos = new Float32Array(n * 3);
  const nor = new Float32Array(n * 3);
  const phi = new Float32Array(n).fill(99);
  let o = 0;
  for (const g of parts) {
    if (!g.attributes.normal) g.computeVertexNormals();
    pos.set(g.attributes.position.array, o * 3);
    nor.set(g.attributes.normal.array, o * 3);
    if (g.attributes.phi) phi.set(g.attributes.phi.array, o);
    o += g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  out.setAttribute('phi', new THREE.BufferAttribute(phi, 1));
  return out;
}

// ---------- the forms ----------
// w: room on the shelf; h: height (for picking); label: where the printed label sits
//   wrap: around a round body of radius r, at most `arc` of the way round; face: flat on the front (+z)
// glass: the body is clear glass and `core` is the liquid inside; printed: label printed straight on the body
const lipSlant = (v) => {
  if (v.y > 0.08) v.y = 0.08 + (v.y - 0.08) * (1 - 0.82 * ((v.z / 0.0118 + 1) / 2));
};
const tubeFlat = (v) => {
  const t = THREE.MathUtils.clamp((v.y - 0.07) / 0.126, 0, 1);
  v.x *= 1 + 0.22 * t;
  v.z *= 1 - 0.88 * Math.pow(t, 0.9);
};
const standUp = new THREE.Matrix4().makeRotationX(Math.PI / 2 - 0.25);
const leanBack = new THREE.Matrix4().makeRotationX(-0.1);

export const SHAPES = {
  bottle: {
    w: 0.11, h: 0.228,
    label: { fam: 'W', kind: 'wrap', r: 0.05, y0: 0.03, y1: 0.14, arc: 0.5 },
    make: (d) => ({
      body: lathe([[0, 0], [0.046, 0, 0.006], [0.05, 0.01, 0.004], [0.05, 0.15, 0.025], [0.03, 0.182, 0.01], [0.017, 0.19], [0.017, 0.2], [0, 0.2]], d),
      cap: lathe([[0, 0.188], [0.021, 0.188, 0.002], [0.021, 0.228, 0.005], [0, 0.228]], d),
    }),
  },
  shampoo: {
    w: 0.1, h: 0.248,
    label: { fam: 'T', kind: 'wrap', r: 0.044, y0: 0.045, y1: 0.18, arc: 0.42 },
    make: (d) => ({
      body: lathe([[0, 0], [0.04, 0, 0.012], [0.045, 0.03], [0.044, 0.19, 0.035], [0.022, 0.215, 0.006], [0, 0.215]], d, { sz: 0.62 }),
      cap: lathe([[0, 0.205], [0.025, 0.205, 0.002], [0.025, 0.242, 0.007], [0, 0.248]], d, { sz: 0.7 }),
    }),
  },
  pump: {
    w: 0.125, h: 0.244,
    label: { fam: 'W', kind: 'wrap', r: 0.058, y0: 0.025, y1: 0.135, arc: 0.48 },
    make: (d) => ({
      body: lathe([[0, 0], [0.054, 0, 0.008], [0.058, 0.012], [0.058, 0.148, 0.022], [0.032, 0.17, 0.006], [0.016, 0.176], [0, 0.176]], d),
      cap: merge([
        disc(0.021, 0.17, 0.198, d, 0.003),
        disc(0.0055, 0.196, 0.226, d, 0),
        disc(0.017, 0.222, 0.244, d, 0.006),
        block(0.045, 0.011, 0.012, 0.03, 0.236, 0),
      ]),
    }),
  },
  foundation: {
    w: 0.085, h: 0.154, glass: true,
    label: { fam: 'W', kind: 'face', w: 0.068, y0: 0.025, y1: 0.08 },
    make: (d) => ({
      body: lathe([[0, 0], [0.038, 0, 0.006], [0.04, 0.008], [0.04, 0.1, 0.012], [0.02, 0.112, 0.004], [0.012, 0.116], [0, 0.116]], d, { n: 3.2, sz: 0.62 }),
      core: lathe([[0, 0.01], [0.034, 0.01, 0.004], [0.034, 0.076], [0, 0.076]], d, { n: 3.2, sz: 0.55 }),
      cap: merge([disc(0.014, 0.112, 0.13, d), disc(0.01, 0.128, 0.154, d, 0.004), block(0.025, 0.007, 0.008, 0.015, 0.147, 0)]),
    }),
  },
  dropper: {
    w: 0.085, h: 0.168, glass: true, amber: true, liquid: '#f3d49a',
    label: { fam: 'W', kind: 'wrap', r: 0.038, y0: 0.018, y1: 0.07, arc: 0.5 },
    make: (d) => ({
      body: lathe([[0, 0], [0.036, 0, 0.006], [0.038, 0.008], [0.038, 0.082, 0.014], [0.016, 0.098, 0.004], [0.013, 0.102], [0, 0.102]], d),
      core: lathe([[0, 0.006], [0.0335, 0.006, 0.003], [0.0335, 0.068], [0, 0.068]], d),
      cap: merge([
        disc(0.018, 0.096, 0.126, d, 0.003),
        lathe([[0, 0.124], [0.012, 0.124], [0.0135, 0.135, 0.004], [0.0125, 0.152, 0.006], [0, 0.168]], d),
      ]),
    }),
  },
  jar: {
    w: 0.145, h: 0.1,
    label: { fam: 'W', kind: 'wrap', r: 0.068, y0: 0.012, y1: 0.058, arc: 0.45 },
    make: (d) => ({
      body: lathe([[0, 0], [0.063, 0, 0.008], [0.068, 0.01, 0.004], [0.068, 0.062], [0.06, 0.066], [0, 0.066]], d),
      cap: lathe([[0, 0.062], [0.071, 0.062, 0.002], [0.071, 0.098, 0.008], [0, 0.1]], d),
    }),
  },
  tube: {
    w: 0.08, h: 0.205,
    label: { fam: 'T', kind: 'wrap', r: 0.035, y0: 0.07, y1: 0.18, arc: 0.42 },
    make: (d) => ({
      body: merge([
        lathe([[0, 0.038], [0.016, 0.038], [0.031, 0.052, 0.008], [0.034, 0.075], [0.035, 0.196], [0, 0.196]], d, { deform: tubeFlat }),
        block(0.086, 0.012, 0.006, 0, 0.199, 0),
      ]),
      cap: lathe([[0, 0], [0.028, 0, 0.004], [0.028, 0.032, 0.003], [0.019, 0.04], [0, 0.04]], d),
    }),
  },
  lipstick: {
    w: 0.045, h: 0.102, lipstick: true,
    label: { fam: 'W', kind: 'wrap', r: 0.0175, y0: 0.01, y1: 0.045, arc: 0.55 },
    make: (d) => ({
      body: lathe([[0, 0], [0.0175, 0, 0.003], [0.0175, 0.052, 0.0015], [0, 0.052]], d),
      cap: lathe([[0, 0.05], [0.0168, 0.05], [0.0168, 0.068, 0.001], [0.0128, 0.069], [0, 0.069]], d),
      core: lathe([[0, 0.066], [0.0118, 0.066], [0.0118, 0.102, 0.003], [0, 0.102]], d, { deform: lipSlant }),
    }),
  },
  wand: {
    w: 0.04, h: 0.168,
    label: { fam: 'T', kind: 'wrap', r: 0.0145, y0: 0.012, y1: 0.092, arc: 0.5 },
    make: (d) => ({
      body: lathe([[0, 0], [0.0135, 0, 0.003], [0.0145, 0.008], [0.0145, 0.098, 0.004], [0.009, 0.104], [0, 0.104]], d),
      cap: lathe([[0, 0.099], [0.0152, 0.099, 0.001], [0.0152, 0.165, 0.006], [0, 0.168]], d),
    }),
  },
  gloss: {
    w: 0.036, h: 0.152, glass: true,
    label: { fam: 'T', kind: 'wrap', r: 0.0135, y0: 0.015, y1: 0.08, arc: 0.5 },
    make: (d) => ({
      body: lathe([[0, 0], [0.0125, 0, 0.004], [0.0135, 0.008], [0.0135, 0.086, 0.003], [0.0085, 0.09], [0, 0.09]], d),
      core: lathe([[0, 0.004], [0.0108, 0.004, 0.002], [0.0108, 0.083], [0, 0.083]], d),
      cap: lathe([[0, 0.087], [0.0142, 0.087, 0.001], [0.0142, 0.15, 0.005], [0, 0.152]], d),
    }),
  },
  pencil: {
    w: 0.028, h: 0.16,
    label: { fam: 'T', kind: 'wrap', r: 0.0072, y0: 0.01, y1: 0.1, arc: 0.55 },
    make: (d) => ({
      body: lathe([[0, 0], [0.0072, 0, 0.001], [0.0072, 0.115], [0, 0.115]], d),
      cap: lathe([[0, 0.11], [0.0076, 0.11, 0.0008], [0.0076, 0.158, 0.004], [0, 0.16]], d),
    }),
  },
  compact: {
    w: 0.125, h: 0.12, printed: true, post: standUp,
    label: { fam: 'W', kind: 'face', w: 0.08, y0: 0.05, y1: 0.082 },
    make: (d) => ({
      body: lathe([[0, 0.014], [0.059, 0.014, 0.001], [0.059, 0.028, 0.006], [0.044, 0.035], [0, 0.035]], d),
      cap: lathe([[0, 0], [0.056, 0, 0.004], [0.059, 0.006], [0.059, 0.0145], [0, 0.0145]], d),
    }),
  },
  palette: {
    w: 0.12, h: 0.085, post: leanBack,
    label: { fam: 'W', kind: 'face', w: 0.1, y0: 0.015, y1: 0.065 },
    make: (d) => ({
      body: lathe([[0, 0], [0.055, 0, 0.003], [0.055, 0.08, 0.003], [0, 0.08]], d, { n: 10, sz: 0.2, box: true }),
    }),
  },
  polish: {
    w: 0.062, h: 0.125, glass: true,
    label: { fam: 'W', kind: 'face', w: 0.044, y0: 0.014, y1: 0.046 },
    make: (d) => ({
      body: lathe([[0, 0], [0.026, 0, 0.006], [0.0275, 0.008], [0.0275, 0.05, 0.01], [0.012, 0.058, 0.003], [0.009, 0.061], [0, 0.061]], d, { n: 3, sz: 0.82 }),
      core: lathe([[0, 0.006], [0.0238, 0.006, 0.004], [0.0238, 0.048, 0.007], [0.0085, 0.056], [0, 0.056]], d, { n: 3, sz: 0.8 }),
      cap: lathe([[0, 0.058], [0.0115, 0.058, 0.001], [0.0115, 0.123, 0.004], [0, 0.125]], d),
    }),
  },
  perfume: {
    w: 0.105, h: 0.155, glass: true, pale: true,
    label: { fam: 'W', kind: 'face', w: 0.08, y0: 0.03, y1: 0.08 },
    make: (d) => ({
      body: lathe([[0, 0], [0.044, 0, 0.008], [0.047, 0.008], [0.047, 0.098, 0.012], [0.02, 0.108, 0.004], [0.009, 0.11], [0, 0.11]], d, { n: 3.5, sz: 0.55 }),
      core: lathe([[0, 0.016], [0.037, 0.016, 0.006], [0.037, 0.072], [0, 0.072]], d, { n: 3.5, sz: 0.45 }),
      cap: merge([disc(0.01, 0.106, 0.118, d, 0), lathe([[0, 0.116], [0.026, 0.116, 0.003], [0.026, 0.152, 0.01], [0, 0.155]], d)]),
    }),
  },
  flacon: {
    w: 0.09, h: 0.148, glass: true, liquid: '#e0a15a',
    label: { fam: 'W', kind: 'face', w: 0.07, y0: 0.02, y1: 0.085 },
    make: (d) => ({
      body: lathe([[0, 0], [0.04, 0, 0.004], [0.041, 0.006], [0.041, 0.1, 0.005], [0.012, 0.104], [0, 0.104]], d, { n: 8, sz: 0.42, box: true }),
      core: lathe([[0, 0.016], [0.033, 0.016, 0.002], [0.033, 0.078], [0, 0.078]], d, { n: 8, sz: 0.32, box: true }),
      cap: lathe([[0, 0.102], [0.019, 0.102, 0.002], [0.019, 0.148, 0.004], [0, 0.148]], d, { n: 8, sz: 0.8, box: true }),
    }),
  },
  mini: {
    w: 0.036, h: 0.135, glass: true, pale: true,
    label: { fam: 'T', kind: 'wrap', r: 0.0145, y0: 0.015, y1: 0.085, arc: 0.5 },
    make: (d) => ({
      body: lathe([[0, 0], [0.0135, 0, 0.003], [0.0145, 0.006], [0.0145, 0.098, 0.004], [0.008, 0.102], [0, 0.102]], d),
      core: lathe([[0, 0.005], [0.0118, 0.005, 0.002], [0.0118, 0.076], [0, 0.076]], d),
      cap: lathe([[0, 0.098], [0.015, 0.098, 0.001], [0.015, 0.133, 0.005], [0, 0.135]], d),
    }),
  },
  spray: {
    w: 0.065, h: 0.205,
    label: { fam: 'T', kind: 'wrap', r: 0.028, y0: 0.015, y1: 0.145, arc: 0.45 },
    make: (d) => ({
      body: lathe([[0, 0], [0.025, 0, 0.004], [0.028, 0.008], [0.028, 0.15, 0.01], [0.019, 0.162, 0.003], [0.012, 0.165], [0, 0.165]], d),
      cap: lathe([[0, 0.16], [0.0275, 0.16, 0.002], [0.0275, 0.198, 0.012], [0, 0.205]], d),
    }),
  },
  box: {
    w: 0.11, h: 0.17,
    label: { fam: 'T', kind: 'face', w: 0.088, y0: 0.012, y1: 0.158 },
    make: (d) => ({ body: lathe([[0, 0], [0.05, 0, 0.003], [0.05, 0.17, 0.003], [0, 0.17]], d, { n: 12, sz: 0.32, box: true }) }),
  },
  boxTall: {
    w: 0.09, h: 0.21,
    label: { fam: 'T', kind: 'face', w: 0.07, y0: 0.012, y1: 0.2 },
    make: (d) => ({
      body: lathe([[0, 0], [0.042, 0, 0.002], [0.042, 0.21, 0.002], [0, 0.21]], d, { n: 12, sz: 0.07, box: true }),
      // the product itself, under the blister on the card
      core: lathe([[0, 0.035], [0.0085, 0.035, 0.004], [0.0085, 0.15, 0.004], [0, 0.15]], d).translate(0.016, 0, 0.012),
    }),
  },
  boxWide: {
    w: 0.14, h: 0.115,
    label: { fam: 'W', kind: 'face', w: 0.11, y0: 0.02, y1: 0.095 },
    make: (d) => ({ body: lathe([[0, 0], [0.065, 0, 0.012], [0.065, 0.112, 0.014], [0, 0.115]], d, { n: 6, sz: 0.45, box: true }) }),
  },
  soap: {
    w: 0.1, h: 0.05,
    label: { fam: 'W', kind: 'face', w: 0.08, y0: 0.008, y1: 0.042 },
    make: (d) => ({ body: lathe([[0, 0], [0.045, 0, 0.003], [0.045, 0.05, 0.003], [0, 0.05]], d, { n: 12, sz: 0.55, box: true }) }),
  },
};

// the 2D catalog shapes, and sub-categories that deserve a form of their own
const FROM = {
  lipstick: 'lipstick', compact: 'compact', mascara: 'wand', polish: 'polish', dropper: 'dropper', bottle: 'bottle',
  pump: 'pump', tube: 'tube', perfume: 'perfume', jar: 'jar', brush: 'boxTall', razor: 'boxTall', pad: 'boxWide',
  shampoo: 'shampoo', toothbrush: 'boxTall', lotus: 'boxWide',
};
const BY_SUB = {
  foundation: 'foundation', concealer: 'wand', eyeshadow: 'palette', lashes: 'palette', eyeliner: 'pencil',
  'brow-pencil': 'pencil', 'lip-liner': 'pencil', 'liquid-lipstick': 'gloss', gloss: 'gloss', shampoo: 'shampoo',
  conditioner: 'shampoo', 'spf-spray': 'spray', 'body-splash': 'spray', deodorant: 'spray', 'men-perfume': 'flacon',
  aftershave: 'flacon', 'pocket-perfume': 'mini', soap: 'soap', tampons: 'box', epilator: 'box',
};
export const stockShape = (s, sub) => BY_SUB[sub] || FROM[s] || 'box';

export const BODY_COLORS = ['#ff7eb6', '#e0499a', '#c77dff', '#8b5cf6', '#f7e8f0', '#f2c4d0', '#d99ab4', '#2b1630', '#ffd6e7', '#b5179e', '#fff6fa', '#e8b4c8', '#7b2cbf', '#ffb3c6'];
export const CAP_COLORS = ['#f3c2a6', '#f3c2a6', '#e5e7eb', '#1b1020', '#fff6fa', '#d4a373', '#c9a0dc'];

// ---------- label atlas: 16 wide labels (2:1) on top, 16 tall ones (1:2) below ----------
const FAMS = {
  W: { y: 0, cw: 512, ch: 256, cols: 4, aspect: 2 },
  T: { y: 1024, cw: 256, ch: 512, cols: 8, aspect: 0.5 },
};
const BRANDS = ['LUMIÈRE', 'VIOLETTA', 'ROSANDA', 'PERLA', 'ADORA', 'SILKA', 'BLOSSOM', 'ARTEMIS', 'NILOUFAR', 'MAHROKH', 'AURA', 'ÉCLAT'];
const FA_LINES = ['فرمول گیاهی', 'ماندگاری بالا', 'مجموعه‌ی لوکس', 'حرفه‌ای'];
const EN_LINES = ['PARIS', 'BEAUTY', 'ESSENTIALS', 'COLLECTION'];
const BANDS = ['#5b1f66', '#b0245e', '#8a5a2b', '#2b1630'];
const SERIF = "Georgia, 'Times New Roman', serif";
const SANS = "'Segoe UI', Arial, sans-serif";
const FARSI = 'Vazirmatn, Tahoma, sans-serif';

// styles: 0 cream paper label, 1 printed dark ink, 2 coloured band, 3 printed light ink
function drawLabel(ctx, fk, idx) {
  const f = FAMS[fk];
  const W = f.cw;
  const H = f.ch;
  const style = idx >> 2;
  const v = idx & 3;
  const brand = BRANDS[(v * 3 + style * 5) % BRANDS.length];
  const ink = style >= 2 ? '#fff8f2' : '#3a1235';
  const accent = style === 0 ? '#b8894a' : style === 1 ? '#a0466f' : '#f1d29a';
  ctx.save();
  ctx.translate((idx % f.cols) * W, f.y + Math.floor(idx / f.cols) * H);
  ctx.beginPath();
  ctx.rect(0, 0, W, H);
  ctx.clip();
  const P = 8; // keep clear of the neighbours (mipmaps)
  if (style === 0) {
    ctx.fillStyle = '#fbf4ee';
    ctx.beginPath();
    ctx.roundRect(P, P, W - 2 * P, H - 2 * P, 16);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(P + 12, P + 12, W - 2 * P - 24, H - 2 * P - 24, 10);
    ctx.stroke();
  } else if (style === 2) {
    ctx.fillStyle = BANDS[v];
    ctx.fillRect(P, P, W - 2 * P, H - 2 * P);
    ctx.fillStyle = accent;
    ctx.fillRect(P, P + 14, W - 2 * P, 3);
    ctx.fillRect(P, H - P - 17, W - 2 * P, 3);
  }
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (s, font, x, y, max, spacing = 0, dir = 'ltr') => {
    ctx.font = font;
    ctx.direction = dir;
    ctx.letterSpacing = `${spacing}px`;
    ctx.fillText(s, x, y, max);
  };
  ctx.fillStyle = ink;
  if (fk === 'W') {
    text(brand, `600 ${v % 2 ? 60 : 52}px ${SERIF}`, W / 2, H * 0.37, W * 0.82, v % 2 ? 6 : 12);
    ctx.fillStyle = accent;
    ctx.fillRect(W * 0.39, H * 0.535, W * 0.22, 3);
    ctx.fillStyle = ink;
    text(FA_LINES[v], `500 32px ${FARSI}`, W / 2, H * 0.67, W * 0.8, 0, 'rtl');
    ctx.globalAlpha = 0.7;
    text(EN_LINES[(v + style) % 4], `600 17px ${SANS}`, W / 2, H * 0.84, W * 0.7, 7);
  } else {
    // a round emblem with the initial, then the name stacked
    ctx.strokeStyle = accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W / 2, H * 0.19, 34, 0, TAU);
    ctx.stroke();
    text(brand[0], `600 40px ${SERIF}`, W / 2, H * 0.195, 60);
    text(brand, `600 ${brand.length > 7 ? 34 : 40}px ${SERIF}`, W / 2, H * 0.38, W * 0.86, 4);
    ctx.fillStyle = accent;
    ctx.fillRect(W * 0.36, H * 0.45, W * 0.28, 3);
    ctx.fillStyle = ink;
    text(FA_LINES[v], `500 26px ${FARSI}`, W / 2, H * 0.53, W * 0.86, 0, 'rtl');
    ctx.globalAlpha = 0.7;
    text(EN_LINES[(v + style) % 4], `600 15px ${SANS}`, W / 2, H * 0.62, W * 0.8, 5);
    ctx.globalAlpha = 0.35;
    for (let k = 0; k < 3; k++) ctx.fillRect(W * (0.26 + k * 0.03), H * (0.72 + k * 0.045), W * (0.48 - k * 0.06), 4);
  }
  ctx.restore();
}

let atlas = null;
function getAtlas() {
  if (atlas) return atlas;
  const S = ATLAS_SIZE;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const draw = () => {
    const ctx = c.getContext('2d');
    ctx.setTransform(S / 2048, 0, 0, S / 2048, 0, 0);
    ctx.clearRect(0, 0, 2048, 2048);
    for (const fk of Object.keys(FAMS)) for (let i = 0; i < 16; i++) drawLabel(ctx, fk, i);
    tex.needsUpdate = true;
  };
  draw();
  // the Persian line needs Vazirmatn: draw again once it is in
  document.fonts?.load(`500 32px Vazirmatn`).then(draw, () => {});
  const pad = 3 / 2048;
  atlas = {
    tex,
    rect(fk, idx) {
      const f = FAMS[fk];
      const x = ((idx % f.cols) * f.cw) / 2048;
      const top = (f.y + Math.floor(idx / f.cols) * f.ch) / 2048;
      const w = f.cw / 2048;
      const h = f.ch / 2048;
      return [x + pad, 1 - top - h + pad, w - 2 * pad, h - 2 * pad];
    },
  };
  return atlas;
}

/** Label coordinates (luv) per vertex; outside 0..1 means no label there. */
function labelUV(g, label) {
  const p = g.attributes.position;
  const ph = g.attributes.phi;
  const luv = new Float32Array(p.count * 2).fill(-9);
  if (label) {
    const f = FAMS[label.fam];
    const avail = label.kind === 'wrap' ? label.arc * TAU * label.r : label.w;
    let H = label.y1 - label.y0;
    let W = f.aspect * H;
    if (W > avail) (W = avail), (H = W / f.aspect);
    const cy = (label.y0 + label.y1) / 2;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    for (let t = 0; t < p.count; t += 3) {
      if (label.kind === 'wrap') {
        const p0 = ph.getX(t);
        if (p0 > 50 || ph.getX(t + 1) > 50 || ph.getX(t + 2) > 50) continue;
        for (let k = 0; k < 3; k++) {
          // unwrapped around the triangle's first corner: one on the seam never spans the label
          let d = ph.getX(t + k) - p0;
          d -= Math.round(d / TAU) * TAU;
          luv[(t + k) * 2] = 0.5 + ((p0 + d) * label.r) / W;
          luv[(t + k) * 2 + 1] = 0.5 + (p.getY(t + k) - cy) / H;
        }
      } else {
        a.fromBufferAttribute(p, t);
        b.fromBufferAttribute(p, t + 1).sub(a);
        c.fromBufferAttribute(p, t + 2).sub(a);
        if (b.cross(c).normalize().z < 0.5) continue;
        for (let k = 0; k < 3; k++) {
          luv[(t + k) * 2] = 0.5 + p.getX(t + k) / W;
          luv[(t + k) * 2 + 1] = 0.5 + (p.getY(t + k) - cy) / H;
        }
      }
    }
  }
  g.setAttribute('luv', new THREE.BufferAttribute(luv, 2));
  return g;
}

const GEO = {};
/** The parts of one form at one level of detail, built once and shared. */
function geometry(shape, level) {
  const key = `${shape}:${level}`;
  if (GEO[key]) return GEO[key];
  const def = SHAPES[shape];
  const raw = def.make(LEVELS[level]);
  const parts = {};
  for (const [k, g] of Object.entries(raw)) parts[k] = merge([g]);
  if (def.post) {
    const box = new THREE.Box3();
    for (const g of Object.values(parts)) {
      g.applyMatrix4(def.post);
      g.computeBoundingBox();
      box.union(g.boundingBox);
    }
    // back on the shelf, centred front to back
    for (const g of Object.values(parts)) g.translate(0, -box.min.y, -(box.min.z + box.max.z) / 2);
  }
  labelUV(parts.body, def.label);
  for (const g of Object.values(parts)) {
    g.deleteAttribute('phi');
    g.computeBoundingSphere();
  }
  return (GEO[key] = parts);
}

// ---------- materials ----------
// The opaque parts (labelled body, cap, the far boxes, the core inside glass) share ONE shader program: each was its
// own program before, and every program costs a compile at the start (~0.2 s on a modest GPU). The part is a uniform
// (uKind), so the branches cost nothing; attributes a part's geometry does not have are simply never read.
const KIND = { body: 0, cap: 1, far: 2, core: 3 };
function stockMaterial(kind, atlasTex, params) {
  const m = new THREE.MeshStandardMaterial(params);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uKind = { value: KIND[kind] };
    sh.uniforms.uLabels = { value: atlasTex };
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
attribute vec4 aLabel;
attribute vec2 luv;
attribute float aFinish;
attribute float aMetal;
attribute vec4 aCap;
varying vec4 vRect;
varying vec2 vLuv;
varying float vFinish;
varying float vMetal;
varying vec4 vCap;
varying float vY;`,
      )
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vRect = aLabel; vLuv = luv; vFinish = aFinish; vMetal = aMetal; vCap = aCap; vY = position.y + 0.5;`);
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform int uKind;
uniform sampler2D uLabels;
varying vec4 vRect;
varying vec2 vLuv;
varying float vFinish;
varying float vMetal;
varying vec4 vCap;
varying float vY;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float labA = 0.0;
        if (uKind == 0) {
          float inL = step(0.0, vLuv.x) * step(vLuv.x, 1.0) * step(0.0, vLuv.y) * step(vLuv.y, 1.0);
          vec4 lab = texture2D(uLabels, vRect.xy + clamp(vLuv, 0.0, 1.0) * vRect.zw) * inL;
          diffuseColor.rgb = mix(diffuseColor.rgb, lab.rgb, lab.a);
          labA = lab.a;
        } else if (uKind == 2) {
          diffuseColor.rgb = mix(diffuseColor.rgb, vCap.rgb, step(vCap.w, vY));
        }`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if (uKind == 0) roughnessFactor = mix(vFinish, 0.42, labA);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
if (uKind == 1) { metalnessFactor = vMetal; roughnessFactor = mix(0.34, 0.16, vMetal); }`);
  };
  m.customProgramCacheKey = () => 'stock';
  return m;
}

// clear glass bodies: see-through, so a program of their own (transparent) anyway
function glassMaterial(atlasTex) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.05, metalness: 0, envMapIntensity: 1.6, transparent: true, opacity: 0.16, depthWrite: false, premultipliedAlpha: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLabels = { value: atlasTex };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec4 aLabel;
attribute vec2 luv;
varying vec4 vRect;
varying vec2 vLuv;`)
      .replace('#include <uv_vertex>', `#include <uv_vertex>
vRect = aLabel; vLuv = luv;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uLabels;
varying vec4 vRect;
varying vec2 vLuv;`)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float inL = step(0.0, vLuv.x) * step(vLuv.x, 1.0) * step(0.0, vLuv.y) * step(vLuv.y, 1.0);
        vec4 lab = texture2D(uLabels, vRect.xy + clamp(vLuv, 0.0, 1.0) * vRect.zw) * inL;
        diffuseColor.rgb = mix(diffuseColor.rgb, lab.rgb, lab.a);
        diffuseColor.a = max(diffuseColor.a, lab.a);`,
      )
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
roughnessFactor = mix(0.05, 0.42, lab.a);`)
      // clear glass: the body fades, its reflections do not; edges catch more light (Fresnel)
      .replace(
        '#include <opaque_fragment>',
        `float fres = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.0);
        float a = clamp(max(diffuseColor.a, fres * 0.9), 0.0, 1.0);
        // thick glass at the edges bends the light away: a cooler, darker rim (unless printed on)
        vec3 body = totalDiffuse * mix(0.92, 0.3, fres * (1.0 - lab.a));
        gl_FragColor = vec4(body * a + totalSpecular, a);`,
      )
      .replace('#include <premultiplied_alpha_fragment>', '');
  };
  m.customProgramCacheKey = () => 'stock-glass';
  return m;
}

// ---------- colours for one product ----------
const METALS = new Set(['#f3c2a6', '#e5e7eb', '#d4a373', '#e6c27a']);
const GLASS_TINTS = ['#ffffff', '#fff2f7', '#f6efff', '#ffffff'];
const FINISHES = [0.14, 0.26, 0.42, 0.6];
const cA = new THREE.Color();
const cB = new THREE.Color();
const luma = (hex) => {
  cA.set(hex);
  return 0.3 * cA.r + 0.59 * cA.g + 0.11 * cA.b;
};
const mixHex = (a, b, t) => `#${cA.set(a).lerp(cB.set(b), t).getHexString()}`;

function paint(def, body, cap, seed) {
  const k = ((seed * 2654435761) >>> 0) / 4294967296; // 0..1, steady per product
  let out;
  if (def.glass) {
    const liquid = def.liquid && k < 0.5 ? mixHex(def.liquid, body, 0.25) : def.pale ? mixHex(body, '#ffffff', 0.45) : body;
    out = { body: def.amber && k > 0.6 ? '#c98a45' : GLASS_TINTS[Math.floor(k * 4)], core: liquid, cap, metal: METALS.has(cap) ? 1 : 0, finish: 0.05 };
  } else if (def.lipstick) {
    // the case takes the "cap" colour, the bullet the product's shade, the sleeve is metal
    out = { body: cap, cap: k < 0.5 ? '#d4a373' : '#e5e7eb', core: body, metal: 1, finish: 0.16 };
  } else {
    out = { body, cap, core: mixHex(body, '#1b1020', 0.35), metal: METALS.has(cap) ? 1 : 0, finish: FINISHES[Math.floor(k * 4)] };
  }
  // pick a label that reads on this body
  const ground = luma(def.glass ? out.core : out.body);
  const printed = def.glass || def.printed;
  const style = printed ? (ground > 0.42 ? 1 : 3) : [0, 2, ground > 0.5 ? 1 : 3][seed % 3];
  out.label = style * 4 + ((seed >> 2) & 3);
  return out;
}

// ---------- the far version: one box per product, all of them in a single draw call ----------
// Seen from the entrance a shelf product is a few pixels tall: a box in its body colour with its cap colour on top
// reads exactly the same. The box's normals lean out towards its corners, so it shades round, not flat.
let farGeo = null;
function farGeometry() {
  if (farGeo) return farGeo;
  const g = new THREE.BoxGeometry(1, 1, 1).toNonIndexed();
  const p = g.attributes.position;
  const n = g.attributes.normal;
  const v = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(n, i);
    if (Math.abs(v.y) > 0.5) continue; // top and bottom stay flat
    c.set(p.getX(i), 0, p.getZ(i)).normalize();
    v.addScaledVector(c, 0.9).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  g.deleteAttribute('uv');
  return (farGeo = g);
}

const farMaterial = (tex) => stockMaterial('far', tex, { roughness: 0.32, metalness: 0, envMapIntensity: 1 });

// size and centre of each form (for its box), and where its cap starts (0..1 up the box; 1 = no cap)
const FAR_FIT = {};
function farFit(shape) {
  if (FAR_FIT[shape]) return FAR_FIT[shape];
  const parts = geometry(shape, 'lo');
  const all = new THREE.Box3();
  for (const g of Object.values(parts)) {
    g.computeBoundingBox();
    all.union(g.boundingBox);
  }
  const size = all.getSize(new THREE.Vector3());
  const centre = all.getCenter(new THREE.Vector3());
  // flat-backed forms are drawn a little narrower, so the box does not look fatter than the product
  const local = new THREE.Matrix4().compose(centre, new THREE.Quaternion(), size.clone().multiply(new THREE.Vector3(0.92, 1, 0.92)));
  let cap = 1;
  if (parts.cap && !SHAPES[shape].lipstick) {
    parts.cap.computeBoundingBox();
    cap = THREE.MathUtils.clamp((parts.cap.boundingBox.min.y - all.min.y) / size.y, 0, 1);
  }
  return (FAR_FIT[shape] = { local, cap });
}

/**
 * Collects placements, then builds the instanced meshes.
 * add(shape, matrix, bodyColor, capColor, label, zone, { back }) → handle {shape, i} usable with setMatrix later.
 *
 * Level of detail ("lod", the default): products are grouped into zones (one shelf bay each). Every zone is drawn
 *   far  → as boxes, inside one instanced mesh shared by the whole store (front row only)
 *   lo   → light versions of the real forms (front row only)
 *   hi   → full forms, front and back rows
 * depending on how far the camera is (updateLOD); only the zone given to focus() — the bay you stand at — is "hi".
 * detail "hero": every product at one fixed level (option level, the finest by default): podiums and window displays.
 * A product can be taken off the shelf (setHidden) and shown on its own (single) — the quick view does this.
 */
export function createStock({ detail = 'lod', tier, layer = 0, level = 'hero' } = {}) {
  if (tier === 'low') (HI = 'hiLite'), (ATLAS_SIZE = 1024);
  const hero = detail === 'hero';
  const lists = Object.fromEntries(Object.keys(SHAPES).map((k) => [k, []]));
  const heroMeshes = {}; // shape → parts (hero only)
  const zones = new Map(); // zone → { byShape: { shape → [index] }, centre, radius, level, meshes: { level → { group, parts } } }
  let pinned = null;
  const { tex, rect } = getAtlas();
  const mats = {
    body: stockMaterial('body', tex, { roughness: 0.3, metalness: 0, envMapIntensity: 1 }),
    glass: glassMaterial(tex),
    cap: stockMaterial('cap', tex, { roughness: 0.3, metalness: 0.5, envMapIntensity: 1.2 }),
    core: stockMaterial('core', tex, { roughness: 0.2, metalness: 0, envMapIntensity: 1.1 }),
  };
  const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', map: shadowTexture(), transparent: true, opacity: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const group = new THREE.Group();
  const col = new THREE.Color();
  const shadows = [];
  const sm = new THREE.Matrix4();
  const sq = new THREE.Quaternion();
  const sp = new THREE.Vector3();
  const ss = new THREE.Vector3();
  const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
  const ID = new THREE.Matrix4();
  const fm = new THREE.Matrix4();
  let far = null; // the shared box mesh
  const lastCam = new THREE.Vector3(1e9, 0, 0);

  /** Instanced meshes (core, body, cap) for a list of products, all of one form. */
  function makeParts(shape, level, items, matrixOf) {
    const def = SHAPES[shape];
    const base = geometry(shape, level);
    const out = {};
    for (const part of ['core', 'body', 'cap']) {
      if (!base[part]) continue;
      const g = base[part].clone();
      const n = items.length;
      if (part === 'body') {
        const lab = new Float32Array(n * 4);
        const fin = new Float32Array(n);
        items.forEach((p, i) => {
          lab.set(rect(def.label?.fam || 'W', p.paint.label), i * 4);
          fin[i] = p.paint.finish;
        });
        g.setAttribute('aLabel', new THREE.InstancedBufferAttribute(lab, 4));
        g.setAttribute('aFinish', new THREE.InstancedBufferAttribute(fin, 1));
      }
      if (part === 'cap') g.setAttribute('aMetal', new THREE.InstancedBufferAttribute(Float32Array.from(items, (p) => p.paint.metal), 1));
      const mesh = new THREE.InstancedMesh(g, part === 'body' ? (def.glass ? mats.glass : mats.body) : mats[part], n);
      items.forEach((p, i) => {
        mesh.setMatrixAt(i, matrixOf(p));
        mesh.setColorAt(i, col.set(p.paint[part]));
      });
      mesh.computeBoundingSphere();
      mesh.layers.set(layer);
      mesh.userData.noShadow = true;
      out[part] = mesh;
    }
    return out;
  }

  const setAt = (parts, i, m) => {
    for (const mesh of Object.values(parts)) {
      mesh.setMatrixAt(i, m);
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
  const shown = (p) => (p.hidden ? ZERO : p.shown);
  const farMatrix = (p) => (p.hidden ? ZERO : fm.multiplyMatrices(p.shown, FAR_FIT[p.shape].local));

  function buildFar() {
    const items = [];
    for (const l of Object.values(lists)) for (const p of l) if (!p.back) items.push(p);
    const caps = new Float32Array(items.length * 4);
    far = new THREE.InstancedMesh(farGeometry().clone(), farMaterial(tex), items.length);
    items.forEach((p, i) => {
      p.fi = i;
      const def = SHAPES[p.shape];
      const fit = farFit(p.shape);
      // what you see of it from afar: glass shows its liquid, a lipstick its case
      const bodyCol = def.glass ? p.paint.core : p.paint.body;
      far.setColorAt(i, col.set(bodyCol));
      col.set(p.paint.cap);
      caps.set([col.r, col.g, col.b, fit.cap], i * 4);
      far.setMatrixAt(i, farMatrix(p));
    });
    far.geometry.setAttribute('aCap', new THREE.InstancedBufferAttribute(caps, 4));
    far.computeBoundingSphere();
    far.layers.set(layer);
    far.userData.noShadow = true;
    group.add(far);
  }

  // a zone's own meshes at one level. At full detail only the front row gets the fine forms: the row behind it
  // is mostly hidden and keeps the light ones. "lo" leaves the back row out altogether.
  function zoneMeshes(z, level) {
    if (z.meshes[level]) return z.meshes[level];
    const zm = { group: new THREE.Group(), sets: [], where: new Map() };
    for (const [shape, idx] of Object.entries(z.byShape)) {
      const front = idx.filter((i) => !lists[shape][i].back);
      const back = level === 'lo' ? [] : idx.filter((i) => lists[shape][i].back);
      for (const [keep, lvl] of [[front, level], [back, 'lo']]) {
        if (!keep.length) continue;
        const set = { shape, keep, parts: makeParts(shape, lvl, keep.map((i) => lists[shape][i]), shown) };
        keep.forEach((i, k) => zm.where.set(`${shape}:${i}`, [set, k]));
        zm.sets.push(set);
        for (const m of Object.values(set.parts)) zm.group.add(m);
      }
    }
    zm.group.visible = false;
    group.add(zm.group);
    return (z.meshes[level] = zm);
  }

  function setLevel(z, level) {
    if (z.level === level) return;
    if (z.level !== 'far') z.meshes[z.level].group.visible = false;
    for (const [shape, idx] of Object.entries(z.byShape))
      for (const i of idx) {
        const p = lists[shape][i];
        if (p.fi >= 0) far.setMatrixAt(p.fi, level === 'far' ? farMatrix(p) : ZERO);
      }
    far.instanceMatrix.needsUpdate = true;
    z.level = level;
    if (level === 'far') return;
    const zm = zoneMeshes(z, level);
    // bring its copies up to date (products may have moved while it was hidden)
    for (const set of zm.sets) set.keep.forEach((i, k) => setAt(set.parts, k, shown(lists[set.shape][i])));
    zm.group.visible = true;
  }

  return {
    group,
    add(shape, matrix, body, cap, label = 0, zone = null, { back = false } = {}) {
      const l = lists[shape];
      const p = { shape, matrix: matrix.clone(), shown: matrix.clone(), paint: paint(SHAPES[shape], body, cap, label), zone, back, fi: -1, hidden: false };
      l.push(p);
      if (zone != null) {
        if (!zones.has(zone)) zones.set(zone, { byShape: {}, box: new THREE.Box3(), level: 'far', meshes: {} });
        const z = zones.get(zone);
        (z.byShape[shape] ||= []).push(l.length - 1);
        z.box.expandByPoint(sp.setFromMatrixPosition(matrix));
      }
      // contact shadow: a soft dark ellipse just under the product (front row only)
      if (!back) {
        matrix.decompose(sp, sq, ss);
        const w = SHAPES[shape].w * ss.x;
        sm.compose(sp.setY(sp.y + 0.002), sq.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)), ss.set(w * 1.35, 0.13, 1));
        shadows.push(sm.clone());
      }
      return { shape, i: l.length - 1 };
    },
    build() {
      if (hero) {
        for (const [k, l] of Object.entries(lists)) {
          if (!l.length) continue;
          heroMeshes[k] = makeParts(k, level === 'hi' ? HI : level, l, shown);
          for (const m of Object.values(heroMeshes[k])) group.add(m);
        }
      } else {
        for (const k of Object.keys(lists)) if (lists[k].length) farFit(k);
        buildFar();
        for (const z of zones.values()) {
          z.centre = z.box.getCenter(new THREE.Vector3());
          z.radius = z.box.getSize(new THREE.Vector3()).length() / 2;
        }
      }
      if (shadows.length) {
        const sh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), shadowMat, shadows.length);
        shadows.forEach((m, i) => sh.setMatrixAt(i, m));
        sh.computeBoundingSphere();
        sh.renderOrder = 1;
        sh.layers.set(layer);
        group.add(sh);
      }
    },
    /**
     * Picks each zone's detail from its distance to the camera. Cheap; call when the camera has moved.
     * Returns true if anything changed.
     */
    updateLOD(cam, mid = 8.5) {
      if (hero || !far) return false;
      lastCam.copy(cam);
      let changed = false;
      for (const [id, z] of zones) {
        const d = z.centre.distanceTo(cam) - z.radius;
        const level = id === pinned ? HI : d < mid ? 'lo' : 'far';
        if (level !== z.level) {
          setLevel(z, level);
          changed = true;
        }
      }
      return changed;
    },
    /** Keeps one zone (the bay you stand in front of) at full detail; null for none. */
    focus(zone) {
      if (hero || zone === pinned) return;
      pinned = zones.has(zone) ? zone : null;
      if (pinned != null) setLevel(zones.get(pinned), HI);
      if (lastCam.x < 1e8) this.updateLOD(lastCam);
    },
    setMatrix(h, m) {
      const p = lists[h.shape][h.i];
      p.shown.copy(m);
      if (hero) return setAt(heroMeshes[h.shape], h.i, shown(p));
      const z = p.zone != null ? zones.get(p.zone) : null;
      if (z && z.level !== 'far') {
        const at = z.meshes[z.level].where.get(`${h.shape}:${h.i}`);
        if (at) setAt(at[0].parts, at[1], shown(p));
      } else if (p.fi >= 0) {
        far.setMatrixAt(p.fi, farMatrix(p));
        far.instanceMatrix.needsUpdate = true;
      }
    },
    baseMatrix(h) {
      return lists[h.shape][h.i].matrix;
    },
    info: (h) => lists[h.shape][h.i],
    /** Takes a product off the shelf (or puts it back, at its own place). */
    setHidden(h, hidden) {
      const p = lists[h.shape][h.i];
      p.hidden = hidden;
      this.setMatrix(h, p.matrix);
    },
    /** One product on its own, at the finest detail, looking like its shelf copy, to be moved around freely. */
    single(h) {
      const p = lists[h.shape][h.i];
      const parts = makeParts(h.shape, 'hero', [p], () => ID);
      const g = new THREE.Group();
      let top = 0;
      for (const m of Object.values(parts)) {
        m.frustumCulled = false;
        m.layers.set(0);
        m.renderOrder = 10; // after the quick view's veil, or the glass (no depth write) is painted over
        g.add(m);
        m.geometry.computeBoundingBox();
        top = Math.max(top, m.geometry.boundingBox.max.y);
      }
      g.userData.height = top;
      g.userData.dispose = () => Object.values(parts).forEach((m) => (m.geometry.dispose(), m.dispose()));
      return g;
    },
    get count() {
      return Object.values(lists).reduce((s, l) => s + l.length, 0);
    },
  };
}

function shadowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.5, 'rgba(0,0,0,.6)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
