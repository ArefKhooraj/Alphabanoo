// Outside the shop, at night: the street, the shop front with its neon sign, two lit display windows and the glass
// double doors. Behind the glass is the real store (hall.js), lit and busy — the facade simply closes its front.
//
//   z = DIM.FRONT            → inside face of the front wall (where the hall ends)
//   z = DIM.FRONT + WALL     → street face; the pavement, the kerb and the road run on from there
//
// Only the shop's own lights light the street, so the street is built from dark materials plus soft glows
// (pools of lamplight, window light spilling on the pavement) instead of real lights: no extra light cost
// for the store inside. Everything here is hidden and freed once the visitor has walked in.
import * as THREE from 'three';
import { neonText, glowTexture, stripGlowTexture } from './textures.js';
import { createStock, BODY_COLORS, CAP_COLORS } from './stock.js';
import { DIM } from './hall.js';
import { mergeStatic } from './merge.js';
import { rng } from '../shared/utils.js';

export const WALL = 0.35;
const HALF = 9.4; // half the facade's width (the hall inside is 17.2 m wide)
const TOP = 9.2;
export const DOOR = { x: 1.7, h: 3.5 };
const WIN = { x0: 2.55, x1: 7.9, y0: 0.6, y1: 4.5 };
const SIGN = { y: 5.95, w: 9.6, h: 1.55 };

function canvasTex(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Night sky: deep plum to a warm city glow at the horizon, a few stars. */
export function skyTexture() {
  return canvasTex(64, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#0b0413');
    g.addColorStop(0.5, '#1c0c2b');
    g.addColorStop(0.78, '#3d1a44');
    g.addColorStop(1, '#5c2a55');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    const r = rng(7);
    for (let i = 0; i < 46; i++) {
      x.fillStyle = `rgba(255,240,250,${0.25 + r() * 0.5})`;
      x.fillRect(r() * w, r() * h * 0.5, 0.7, 0.7);
    }
  });
}

/** Pavement: large dark stone slabs with fine joints. */
function paveTexture() {
  return canvasTex(512, 512, (x, w) => {
    x.fillStyle = '#2b2230';
    x.fillRect(0, 0, w, w);
    const r = rng(11);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const k = 0.9 + r() * 0.2;
        x.fillStyle = `rgb(${43 * k | 0},${35 * k | 0},${49 * k | 0})`;
        x.fillRect(i * 128 + 2, j * 128 + 2, 124, 124);
      }
    x.strokeStyle = 'rgba(10,4,12,.8)';
    x.lineWidth = 3;
    for (let i = 0; i <= 4; i++) {
      x.beginPath();
      x.moveTo(i * 128, 0);
      x.lineTo(i * 128, w);
      x.moveTo(0, i * 128);
      x.lineTo(w, i * 128);
      x.stroke();
    }
  }, { repeat: [1, 1] });
}

/** One face of the hanging door sign: «باز است · OPEN» or «بسته است · CLOSED». */
function hangSignTexture(open) {
  return canvasTex(512, 280, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, open ? '#fff8fc' : '#f6eef2');
    g.addColorStop(1, open ? '#f6e1ee' : '#e9dde3');
    x.fillStyle = g;
    x.fillRect(0, 0, w, h);
    x.strokeStyle = '#c99a52';
    x.lineWidth = 7;
    x.strokeRect(16, 16, w - 32, h - 32);
    x.lineWidth = 2;
    x.strokeRect(28, 28, w - 56, h - 56);
    x.direction = 'rtl';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = open ? '#5a136b' : '#8c1a3c';
    x.font = '900 104px Vazirmatn';
    x.fillText(open ? 'باز است' : 'بسته است', w / 2, h * 0.43);
    x.direction = 'ltr';
    x.fillStyle = open ? '#c2378a' : '#9a7480';
    x.font = '800 38px Vazirmatn';
    if ('letterSpacing' in x) x.letterSpacing = '12px';
    x.fillText(open ? 'OPEN' : 'CLOSED', w / 2 + 6, h * 0.76);
  });
}

/** Awning cloth: broad violet and pink stripes, a fine pale line between them. */
function awningTexture(stripes) {
  return canvasTex(64 * stripes, 64, (x, w, h) => {
    for (let i = 0; i < stripes; i++) {
      x.fillStyle = i % 2 ? '#f3a9cf' : '#7d2ab8';
      x.fillRect(i * 64, 0, 64, h);
      x.fillStyle = 'rgba(255,240,248,.55)';
      x.fillRect(i * 64, 0, 2, h);
    }
  });
}

/** Lettering on the door glass: «خوش آمدید» and the opening hours. */
function doorDecal() {
  return canvasTex(512, 256, (x, w, h) => {
    x.direction = 'rtl';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillStyle = 'rgba(255,236,214,.95)';
    x.font = '800 92px Vazirmatn';
    x.fillText('خوش آمدید', w / 2, h * 0.42);
    x.font = '500 34px Vazirmatn';
    x.fillStyle = 'rgba(255,214,234,.85)';
    x.fillText('هر روز ۹ صبح تا ۱۰ شب', w / 2, h * 0.8);
  });
}

function rectShape(x0, y0, x1, y1) {
  const s = new THREE.Shape();
  s.moveTo(x0, y0);
  s.lineTo(x1, y0);
  s.lineTo(x1, y1);
  s.lineTo(x0, y1);
  s.closePath();
  return s;
}

/**
 * @param {object} o
 * @param {THREE.Scene} o.scene
 */
export function createStreet({ scene }) {
  const F = DIM.FRONT;
  const S = F + WALL; // street face
  const group = new THREE.Group();
  scene.add(group);

  // ---------- materials (dark, so the shop's daylight inside does not make the street look like day) ----------
  const night = (o) => {
    const m = new THREE.MeshStandardMaterial(o);
    m.fog = false;
    return m;
  };
  const plum = night({ color: '#2a0f32', roughness: 0.34, envMapIntensity: 0.55 });
  const plumDeep = night({ color: '#14061a', roughness: 0.5, envMapIntensity: 0.3 });
  const gold = night({ color: '#d9b06a', metalness: 1, roughness: 0.3, envMapIntensity: 0.75 });
  // faintly tinted glass: the bright shop behind it keeps some depth, and the glass catches a little light
  const glass = night({ color: '#3a1840', roughness: 0.05, transparent: true, opacity: 0.16, envMapIntensity: 0.6, depthWrite: false });
  // materials are shared by key, so the many small pieces of the facade can be merged into a few draw calls
  const cache = new Map();
  const shared = (key, make) => cache.get(key) ?? cache.set(key, make()).get(key);
  const warm = (color) => shared(`warm${color}`, () => new THREE.MeshBasicMaterial({ color, toneMapped: false, fog: false }));
  const glowTex = glowTexture();
  const stripTex = stripGlowTexture();

  const add = (geo, mat, x, y, z, parent = group) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  };
  /** A soft light pool or halo: an additive glow plane. flat → lying on the ground. */
  const glow = (x, y, z, w, h, color, opacity, { flat = false, map = glowTex, own = false } = {}) => {
    const make = () => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
    const m = add(new THREE.PlaneGeometry(w, h), own ? make() : shared(`glow${color}${opacity}${map.uuid}`, make), x, y, z);
    if (flat) m.rotation.x = -Math.PI / 2;
    return m;
  };

  // ---------- the street ----------
  const paveTex = paveTexture();
  paveTex.repeat.set(60 / 2.4, 6 / 2.4);
  const pave = add(new THREE.PlaneGeometry(60, 6), night({ map: paveTex, roughness: 0.62, envMapIntensity: 0.3 }), 0, 0, S + 3);
  pave.rotation.x = -Math.PI / 2;
  add(new THREE.BoxGeometry(60, 0.16, 0.25), night({ color: '#4a3d4d', roughness: 0.7, envMapIntensity: 0.3 }), 0, -0.07, S + 6.1);
  const road = add(new THREE.PlaneGeometry(80, 40), night({ color: '#110c15', roughness: 0.28, envMapIntensity: 0.22 }), 0, -0.15, S + 26);
  road.rotation.x = -Math.PI / 2;
  // a pale dashed line down the middle of the road
  for (let x = -36; x < 36; x += 4) {
    const d = add(new THREE.PlaneGeometry(1.8, 0.12), warm('#3a3140'), x, -0.145, S + 14);
    d.rotation.x = -Math.PI / 2;
  }

  // neighbours: dark frontages with a few lit windows
  const winLit = warm('#ffcf9a');
  const winDim = warm('#3b2342');
  const r = rng(5);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(16, 13, 2), night({ color: '#180b1e', roughness: 0.8, envMapIntensity: 0.15 }), s * (HALF + 8.05), 6.5, F - 0.7);
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 3; j++) {
        const wx = s * (HALF + 2 + i * 3.6);
        add(new THREE.PlaneGeometry(1.3, 1.6), r() < 0.45 ? winLit : winDim, wx, 3.4 + j * 3.2, F + 0.31);
      }
  }

  // street lamps, each with its pool of light on the pavement
  const lampHead = warm('#ffe2b8');
  for (const s of [-1, 1]) {
    const x = s * 11.5;
    add(new THREE.CylinderGeometry(0.07, 0.09, 4.6, 10), plumDeep, x, 2.3, S + 5.4);
    add(new THREE.CylinderGeometry(0.025, 0.025, 0.7, 6).rotateX(Math.PI / 2), plumDeep, x, 4.55, S + 5.1);
    add(new THREE.SphereGeometry(0.18, 16, 10), lampHead, x, 4.42, S + 4.8);
    glow(x, 4.42, S + 4.85, 1.6, 1.6, '#ffcf96', 0.55);
    glow(x, 0.01, S + 4.6, 7, 7, '#ffb877', 0.22, { flat: true });
  }

  // ---------- the facade ----------
  const outline = rectShape(-HALF, 0, HALF, TOP);
  outline.holes.push(rectShape(-DOOR.x, 0, DOOR.x, DOOR.h), rectShape(WIN.x0, WIN.y0, WIN.x1, WIN.y1), rectShape(-WIN.x1, WIN.y0, -WIN.x0, WIN.y1));
  const front = add(new THREE.ExtrudeGeometry(outline, { depth: WALL, bevelEnabled: false, curveSegments: 1 }), plum, 0, 0, F);
  front.userData.keep = true;

  // gold frames round the openings, pilasters, cornice
  const frame = (x0, y0, x1, y1, t = 0.08) => {
    const z = S + 0.025;
    add(new THREE.BoxGeometry(x1 - x0 + t * 2, t, 0.06), gold, (x0 + x1) / 2, y1 + t / 2, z);
    if (y0 > 0) add(new THREE.BoxGeometry(x1 - x0 + t * 2, t, 0.06), gold, (x0 + x1) / 2, y0 - t / 2, z);
    for (const x of [x0 - t / 2, x1 + t / 2]) add(new THREE.BoxGeometry(t, y1 - y0 + (y0 > 0 ? t * 2 : t), 0.06), gold, x, (y0 + y1 + (y0 > 0 ? 0 : t)) / 2, z);
  };
  frame(-DOOR.x, 0, DOOR.x, DOOR.h);
  frame(WIN.x0, WIN.y0, WIN.x1, WIN.y1);
  frame(-WIN.x1, WIN.y0, -WIN.x0, WIN.y1);
  for (const x of [-HALF + 0.12, HALF - 0.12]) add(new THREE.BoxGeometry(0.24, TOP, 0.12), gold, x, TOP / 2, S + 0.06);
  add(new THREE.BoxGeometry(HALF * 2 + 0.2, 0.22, 0.3), plumDeep, 0, TOP - 0.11, S + 0.14);
  add(new THREE.BoxGeometry(HALF * 2 + 0.2, 0.05, 0.32), gold, 0, TOP - 0.25, S + 0.15);
  // window sills
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(WIN.x1 - WIN.x0 + 0.4, 0.1, 0.3), plumDeep, (s * (WIN.x0 + WIN.x1)) / 2, WIN.y0 - 0.13, S + 0.12);
  // window glass, set into the middle of the wall
  for (const s of [-1, 1]) add(new THREE.PlaneGeometry(WIN.x1 - WIN.x0, WIN.y1 - WIN.y0), glass, (s * (WIN.x0 + WIN.x1)) / 2, (WIN.y0 + WIN.y1) / 2, F + WALL * 0.5).renderOrder = 2;
  // warm light from inside falling out on the pavement, in front of each window and the door
  for (const s of [-1, 1]) glow((s * (WIN.x0 + WIN.x1)) / 2, 0.012, S + 1.5, WIN.x1 - WIN.x0 + 0.6, 3.2, '#ffd9b8', 0.16, { flat: true, map: stripTex });
  glow(0, 0.013, S + 1.7, DOOR.x * 2 + 0.4, 3.6, '#ffdcc0', 0.2, { flat: true, map: stripTex });

  // the sign: a lacquered board, neon lettering standing in front of it, its glow on the wall
  add(new THREE.BoxGeometry(SIGN.w, SIGN.h, 0.14), plumDeep, 0, SIGN.y, S + 0.07);
  for (const dy of [-SIGN.h / 2, SIGN.h / 2]) add(new THREE.BoxGeometry(SIGN.w + 0.1, 0.045, 0.17), gold, 0, SIGN.y + dy, S + 0.08);
  const neonMat = new THREE.MeshBasicMaterial({ map: neonText('Alphabano', { sub: 'BEAUTY BOUTIQUE', size: 150, subSize: 40 }), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });
  add(new THREE.PlaneGeometry(6.2, 1.55), neonMat, 0, SIGN.y + 0.02, S + 0.17);
  const signGlow = glow(0, SIGN.y, S + 0.15, 11, 3.4, '#ff4fa3', 0.16, { own: true });

  // a striped cloth awning over the door: sloping out from the wall, a scalloped valance along its front edge
  {
    const AW = DOOR.x * 2 + 1.3; // width
    const N = 12; // stripes
    const top = DOOR.h + 1.05; // where it meets the wall
    const out = 1.15; // how far it reaches over the pavement
    const drop = 0.62; // how much lower its front edge is
    const cloth = night({ map: awningTexture(N), roughness: 0.85, envMapIntensity: 0.55 });
    const len = Math.hypot(out, drop);
    const slope = add(new THREE.BoxGeometry(AW, 0.025, len), cloth, 0, top - drop / 2, S + out / 2);
    slope.rotation.x = Math.atan2(drop, out);
    // valance: one scallop per stripe (its uvs are in metres, so the stripes are lined up by the texture's repeat)
    const VH = 0.2;
    const w = AW / N;
    const shape = new THREE.Shape();
    shape.moveTo(-AW / 2, 0);
    shape.lineTo(AW / 2, 0);
    shape.lineTo(AW / 2, -VH);
    for (let i = N - 1; i >= 0; i--) {
      const x0 = -AW / 2 + i * w;
      shape.quadraticCurveTo(x0 + w / 2, -VH - 0.2, x0, -VH);
    }
    shape.closePath();
    const valTex = awningTexture(N);
    valTex.wrapS = THREE.RepeatWrapping;
    valTex.repeat.set(1 / AW, 1);
    valTex.offset.set(0.5, 0);
    add(new THREE.ShapeGeometry(shape, 6), night({ map: valTex, roughness: 0.85, envMapIntensity: 0.55 }), 0, top - drop + 0.01, S + out + 0.012);
    // gold rail along the wall and the front bar, two thin arms holding it out
    add(new THREE.CylinderGeometry(0.03, 0.03, AW + 0.1, 10).rotateZ(Math.PI / 2), gold, 0, top, S + 0.03);
    add(new THREE.CylinderGeometry(0.022, 0.022, AW + 0.06, 10).rotateZ(Math.PI / 2), gold, 0, top - drop, S + out);
    for (const sx of [-1, 1]) {
      const arm = add(new THREE.CylinderGeometry(0.014, 0.014, len, 6), gold, sx * (AW / 2 - 0.05), top - drop / 2 - 0.03, S + out / 2);
      arm.rotation.x = Math.atan2(out, -drop);
    }
  }
  // two lanterns beside the door, and a little light under the awning
  for (const s of [-1, 1]) {
    const x = s * (DOOR.x + 0.32);
    add(new THREE.BoxGeometry(0.2, 0.4, 0.05), gold, x, 2.45, S + 0.03);
    add(new THREE.BoxGeometry(0.13, 0.28, 0.13), warm('#ffe3c4'), x, 2.45, S + 0.12);
    glow(x, 2.45, S + 0.2, 1.3, 1.3, '#ffcc99', 0.4);
  }
  glow(0, DOOR.h + 0.2, S + 0.7, 4.4, 1.6, '#ffe3c8', 0.2);

  // two clipped bay trees in lacquered pots, and a mat at the door
  {
    const potMat = night({ color: '#e9dfe3', roughness: 0.3, envMapIntensity: 0.4 });
    const leaf = night({ color: '#173622', roughness: 0.85, envMapIntensity: 0.25 });
    for (const s of [-1, 1]) {
      const x = s * (DOOR.x + 0.42);
      add(new THREE.CylinderGeometry(0.24, 0.18, 0.52, 20), potMat, x, 0.26, S + 0.45);
      add(new THREE.TorusGeometry(0.24, 0.016, 6, 28).rotateX(Math.PI / 2), gold, x, 0.49, S + 0.45);
      add(new THREE.CylinderGeometry(0.022, 0.026, 0.42, 6), plumDeep, x, 0.72, S + 0.45);
      add(new THREE.SphereGeometry(0.33, 18, 12), leaf, x, 1.2, S + 0.45);
    }
  }
  const mat = add(
    new THREE.PlaneGeometry(2.2, 0.9),
    night({
      map: canvasTex(512, 210, (x, w, h) => {
        x.fillStyle = '#9c2f68';
        x.fillRect(0, 0, w, h);
        x.strokeStyle = '#e8c27e';
        x.lineWidth = 8;
        x.strokeRect(14, 14, w - 28, h - 28);
        x.fillStyle = '#ffe9f3';
        x.direction = 'rtl';
        x.textAlign = 'center';
        x.textBaseline = 'middle';
        x.font = '800 70px Vazirmatn';
        x.fillText('Alphabano', w / 2, h / 2 + 4);
      }),
      roughness: 1,
      envMapIntensity: 0.2,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    }),
    0, 0.008, S + 0.75,
  );
  mat.rotation.x = -Math.PI / 2;

  // ---------- glass double doors, hinged at the jambs, opening inwards ----------
  const doorW = DOOR.x - 0.01;
  const decal = new THREE.MeshBasicMaterial({ map: doorDecal(), transparent: true, depthWrite: false, toneMapped: false, fog: false });
  const doors = [1, -1].map((side) => {
    const hinge = new THREE.Group();
    hinge.position.set(side * DOOR.x, 0, F + WALL * 0.5);
    group.add(hinge);
    const ox = (-side * doorW) / 2;
    add(new THREE.PlaneGeometry(doorW - 0.12, DOOR.h - 0.14), glass, ox, DOOR.h / 2, 0, hinge).renderOrder = 2;
    for (const y of [0.05, DOOR.h - 0.05]) add(new THREE.BoxGeometry(doorW, 0.1, 0.06), gold, ox, y, 0, hinge);
    for (const x of [ox - doorW / 2 + 0.035, ox + doorW / 2 - 0.035]) add(new THREE.BoxGeometry(0.07, DOOR.h, 0.06), gold, x, DOOR.h / 2, 0, hinge);
    // a long pull handle by the meeting edge
    const hx = ox - side * (doorW / 2 - 0.16);
    add(new THREE.CylinderGeometry(0.02, 0.02, 1.1, 12), gold, hx, 1.3, 0.1, hinge);
    for (const y of [0.82, 1.78]) add(new THREE.CylinderGeometry(0.011, 0.011, 0.08, 6).rotateX(Math.PI / 2), gold, hx, y, 0.055, hinge);
    add(new THREE.PlaneGeometry(1.05, 0.52), decal, ox + side * 0.04, 2.62, 0.035, hinge).renderOrder = 3;
    return { hinge, side, ox };
  });

  // ---------- the way in: an «open» sign hanging on a chain inside the right-hand door ----------
  // It sways a little in the draught; under the pointer it swings, and when clicked it spins round on its chain
  // (showing its «closed» back for a moment) before the doors open.
  const sign = { spin: 0, a: 0, v: 0 };
  {
    const { hinge, ox } = doors[0]; // side 1: the right-hand door, seen from the street
    const pivot = new THREE.Group();
    pivot.position.set(ox, 2.24, 0.1);
    hinge.add(pivot);
    const BW = 0.84;
    const BH = 0.46;
    const drop = 0.36; // from the hook to the top of the board
    const edge = gold;
    const face = (open) => new THREE.MeshBasicMaterial({ map: hangSignTexture(open), color: '#ece2e8', fog: false });
    const board = new THREE.Mesh(new THREE.BoxGeometry(BW, BH, 0.03), [edge, edge, edge, edge, face(true), face(false)]);
    board.position.y = -drop - BH / 2;
    pivot.add(board);
    // the hook on the glass, and the chain in a V from it to the two top corners
    add(new THREE.SphereGeometry(0.028, 12, 8), gold, 0, 0.01, -0.03, pivot);
    const link = new THREE.TorusGeometry(0.014, 0.0035, 5, 10);
    link.scale(1, 1.55, 1);
    const yAxis = new THREE.Vector3(0, 1, 0);
    for (const cx of [-BW / 2 + 0.07, BW / 2 - 0.07]) {
      const end = new THREE.Vector3(cx, -drop, 0);
      const dir = end.clone().normalize();
      const n = Math.round(end.length() / 0.03);
      for (let i = 0; i < n; i++) {
        const l = add(link, gold, 0, 0, 0, pivot);
        l.position.copy(end).multiplyScalar((i + 0.5) / n);
        l.quaternion.setFromUnitVectors(yAxis, dir);
        if (i % 2) l.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, Math.PI / 2));
      }
    }
    mergeStatic(pivot); // the chain's links: one draw call
    sign.pivot = pivot;
    sign.board = board;
  }
  const door = { open: 0 };

  // ---------- inside, behind the glass: window displays and two tables near the door ----------
  const display = createStock({ detail: 'hero', level: 'hi' });
  const lacquer = new THREE.MeshStandardMaterial({ color: '#f7f1ec', roughness: 0.28 });
  const goldIn = new THREE.MeshStandardMaterial({ color: '#e6c27a', roughness: 0.26, metalness: 1 });
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const put = (shape, x, y, z, ry, sc, seed) => {
    const rr = rng(seed);
    m4.compose(new THREE.Vector3(x, y, z), q.setFromAxisAngle(up, ry), new THREE.Vector3(sc, sc, sc));
    display.add(shape, m4, BODY_COLORS[Math.floor(rr() * BODY_COLORS.length)], CAP_COLORS[Math.floor(rr() * CAP_COLORS.length)], Math.floor(rr() * 64));
  };
  // window displays: three lacquered steps with gold edges behind each window, products facing the street
  const STEPS = [[0.32, 0.9], [0.62, 0.62], [0.92, 0.34]]; // height, depth offset
  const WINDOW_SET = [['perfume', 'flacon', 'perfume'], ['pump', 'jar', 'dropper', 'bottle'], ['lipstick', 'polish', 'compact', 'polish', 'lipstick', 'gloss']];
  for (const s of [-1, 1]) {
    const cx = (s * (WIN.x0 + WIN.x1)) / 2;
    STEPS.forEach(([h, dz], i) => {
      const w = 3.6 - i * 0.7;
      const z = F - 1.25 + dz;
      add(new THREE.BoxGeometry(w, h, 0.32), lacquer, cx, h / 2, z);
      add(new THREE.BoxGeometry(w + 0.02, 0.025, 0.34), goldIn, cx, h - 0.012, z);
      const set = WINDOW_SET[2 - i];
      const sc = [2.6, 2.3, 2.0][2 - i];
      set.forEach((shape, k) => {
        const x = cx + (k - (set.length - 1) / 2) * (w / (set.length + 0.4));
        put(shape, x, h, z, k % 2 ? 0.15 : -0.15, sc, s * 100 + i * 10 + k);
      });
    });
    glow(cx, 2.2, F - 1.7, 6.2, 4.2, '#fff0e4', 0.1);
  }
  // round tables in the entrance, where the shoppers stop
  const TABLES = [
    { x: 5.4, z: F - 5.4 },
    { x: -5.3, z: F - 5.8 },
  ];
  for (const t of TABLES) {
    add(new THREE.CylinderGeometry(0.8, 0.8, 0.06, 40), lacquer, t.x, 0.86, t.z);
    add(new THREE.TorusGeometry(0.8, 0.015, 6, 48).rotateX(Math.PI / 2), goldIn, t.x, 0.86, t.z);
    add(new THREE.CylinderGeometry(0.06, 0.06, 0.84, 12), goldIn, t.x, 0.42, t.z);
    add(new THREE.CylinderGeometry(0.4, 0.45, 0.04, 28), goldIn, t.x, 0.02, t.z);
    ['perfume', 'jar', 'pump', 'lipstick', 'compact', 'bottle', 'polish'].forEach((shape, k) => {
      const a = (k / 7) * Math.PI * 2;
      put(shape, t.x + Math.cos(a) * 0.48, 0.89, t.z + Math.sin(a) * 0.48, -a + Math.PI / 2, 1.5, Math.round(t.x * 10) + k);
    });
  }
  display.build();
  group.add(display.group);
  mergeStatic(group);

  // ---------- poses ----------
  /** Where the camera stands on the pavement: the whole shop front in view, door in the middle. */
  function streetPose(aspect, out = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 42 }) {
    const portrait = aspect < 1;
    out.fov = portrait ? 52 : 42;
    const tan = Math.tan(THREE.MathUtils.degToRad(out.fov / 2));
    // wide: both windows; portrait: the door and a part of each window
    const wantW = portrait ? 7.6 : 19.5;
    const d = THREE.MathUtils.clamp(wantW / (2 * tan * aspect), 11, 24);
    out.pos.set(0, portrait ? 2.2 : 2.0, S + d);
    out.look.set(0, portrait ? 3.4 : 3.15, F);
    return out;
  }

  return {
    group,
    doors: door,
    tables: TABLES,
    windows: [-1, 1].map((s) => ({ x: (s * (WIN.x0 + WIN.x1)) / 2, z: F - 0.6 })),
    streetPose,
    /** Right in front of the door, and just through it. */
    doorstep: (out = new THREE.Vector3()) => out.set(0, 1.68, S + 2.3),
    threshold: (out = new THREE.Vector3()) => out.set(0, 1.72, F - 1.6),
    sign,
    /** Give the hanging sign a push: it swings and settles. */
    nudgeSign(strength = 1) {
      sign.v += strength * 1.6;
    },
    update(t) {
      for (const { hinge, side } of doors) hinge.rotation.y = side * door.open * 1.35;
      // the sign: a damped pendulum, plus a faint draught; the spin is driven from outside (main.js, enter)
      const dt = Math.min(Math.max(t - (sign.t ?? t), 0), 0.05);
      sign.t = t;
      sign.v += (-30 * sign.a - 2.2 * sign.v) * dt;
      sign.a += sign.v * dt;
      sign.pivot.rotation.set(0, sign.spin * Math.PI * 2, sign.a + 0.02 * Math.sin(t * 1.3));
      // the neon breathes very slightly, as real neon does
      const f = 0.94 + 0.06 * Math.sin(t * 2.1) * Math.sin(t * 0.7);
      neonMat.opacity = f;
      signGlow.material.opacity = 0.16 * f;
    },
    /** Gone for good: everything here is freed. */
    dispose() {
      scene.remove(group);
      group.traverse((o) => {
        o.geometry?.dispose();
        const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
        for (const m of ms) {
          m.map?.dispose();
          m.dispose();
        }
      });
    },
  };
}
