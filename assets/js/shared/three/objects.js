// The 12 category objects, modelled in code (no photos or models needed): glass bodies with coloured liquid inside,
// rose-gold metal, pearl plastics. Each builder returns a Group centred on its origin and about 0.9 units tall.
import * as THREE from 'three';

const V2 = (r, y) => new THREE.Vector2(r, y);
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map(([r, y]) => V2(r, y)), seg);

// ---------- materials (cached by key so identical looks share one program and one instance) ----------
const cache = new Map();
const once = (key, make) => cache.get(key) || cache.set(key, unify(make())).get(key);

// One shader for every physical look. Each feature that is switched on (clearcoat, iridescence, sheen) makes another
// shader program, and compiling programs is the slowest part of the start on browsers that cannot compile in the
// background (Firefox). So every physical material switches all of them on, at an invisible strength where its look
// does not use one: they all share one program. Faceted shapes get faceted geometry (see mesh) instead of flatShading.
function unify(m) {
  if (!m.isMeshPhysicalMaterial) return m;
  if (!(m.clearcoat > 0)) m.clearcoat = 0.001;
  if (!(m.iridescence > 0)) m.iridescence = 0.001;
  if (!(m.sheen > 0)) {
    m.sheen = 0.001;
    m.sheenColor.set(0x000000);
  }
  if (m.flatShading) {
    m.flatShading = false;
    m.userData.facets = true;
  }
  return m;
}

const glass = (tint = '#ffe4f3', { rough = 0.05, thick = 0.4, flat = false } = {}) =>
  once(`glass${tint}${rough}${thick}${flat}`, () =>
    new THREE.MeshPhysicalMaterial({
      color: tint,
      metalness: 0,
      roughness: rough,
      transmission: 1,
      thickness: thick,
      ior: 1.45,
      attenuationColor: new THREE.Color(tint),
      attenuationDistance: 1.4,
      iridescence: 0.35,
      iridescenceIOR: 1.3,
      iridescenceThicknessRange: [200, 600],
      clearcoat: 1,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.35,
      flatShading: flat,
    }),
  );
const liquid = (c) => once(`liq${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.28, clearcoat: 0.6 }));
const gloss = (c) => once(`gloss${c}`, () => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08 }));
const pearl = (c) =>
  once(`pearl${c}`, () =>
    new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 1, iridescence: 0.9, iridescenceIOR: 1.5, sheen: 1, sheenColor: new THREE.Color('#ffffff') }),
  );
const GOLD = () => once('gold', () => new THREE.MeshStandardMaterial({ color: '#f3c2a6', metalness: 1, roughness: 0.24, envMapIntensity: 1.2 }));
const MIRROR = () => once('mirror', () => new THREE.MeshStandardMaterial({ color: '#fff1f8', metalness: 1, roughness: 0.03 }));
const SILVER = () => once('silver', () => new THREE.MeshStandardMaterial({ color: '#e5e7eb', metalness: 1, roughness: 0.18 }));

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  if (mat.userData.facets) {
    // a face normal per triangle: the faceted look of flatShading, without its own shader program
    geo = geo.index ? geo.toNonIndexed() : geo;
    geo.computeVertexNormals();
  }
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};

// ---------- builders ----------
const builders = {
  compact() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.12, 64), pearl('#f9a8d4')));
    g.add(mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 48), liquid('#f7b7c8'), 0, 0.055, 0));
    g.add(mesh(new THREE.TorusGeometry(0.42, 0.016, 12, 64), GOLD(), 0, 0.0, 0).rotateX(Math.PI / 2));
    const hinge = new THREE.Group();
    hinge.position.set(0, 0.07, -0.42);
    const lid = new THREE.Group();
    lid.position.set(0, 0, 0.42);
    lid.add(mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.06, 64), glass('#f5d0fe', { thick: 0.2 }), 0, 0.03, 0));
    lid.add(mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.006, 48), MIRROR(), 0, -0.003, 0));
    lid.add(mesh(new THREE.TorusGeometry(0.42, 0.014, 12, 64), GOLD(), 0, 0.03, 0).rotateX(Math.PI / 2));
    hinge.add(lid);
    hinge.rotation.x = -1.05;
    g.add(hinge);
    g.rotation.set(0.55, 0.5, 0);
    return g;
  },

  mascara() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.5, 40), glass('#f5d0fe'), 0, -0.22, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.46, 32), liquid('#3b0a45'), 0, -0.22, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.104, 0.104, 0.05, 40), GOLD(), 0, 0.055, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.095, 0.1, 0.42, 40), gloss('#c026d3'), 0, 0.29, 0));
    g.add(mesh(new THREE.SphereGeometry(0.095, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), gloss('#c026d3'), 0, 0.5, 0));
    g.rotation.z = -0.42;
    return g;
  },

  lipstick() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.42, 48), glass('#fbcfe8'), 0, -0.2, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.38, 40), GOLD(), 0, -0.2, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.16, 48), GOLD(), 0, 0.08, 0));
    const bullet = new THREE.CylinderGeometry(0.1, 0.1, 0.34, 40, 6);
    const p = bullet.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      if (y > 0.16) p.setY(i, y - (p.getX(i) + 0.1) * 0.85);
    }
    bullet.computeVertexNormals();
    g.add(mesh(bullet, once('bullet', () => new THREE.MeshPhysicalMaterial({ color: '#e11d74', roughness: 0.38, clearcoat: 0.35, clearcoatRoughness: 0.3, sheen: 0.6, sheenColor: new THREE.Color('#ff9ccc') })), 0, 0.31, 0));
    g.rotation.set(0.15, 0.6, -0.12);
    return g;
  },

  polish() {
    const g = new THREE.Group();
    const body = [[0, -0.26], [0.22, -0.26], [0.26, -0.21], [0.26, 0.05], [0.19, 0.14], [0.08, 0.17], [0, 0.17]];
    g.add(mesh(lathe(body, 8), glass('#fce7f3', { flat: true, thick: 0.6 })));
    const inner = body.map(([r, y]) => [r * 0.84, y * 0.86 - 0.02]);
    g.add(mesh(lathe(inner, 8), liquid('#db2777')));
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 32), GOLD(), 0, 0.2, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.36, 32), gloss('#2e1065'), 0, 0.4, 0));
    g.rotation.y = Math.PI / 8;
    return g;
  },

  dropper() {
    const g = new THREE.Group();
    const body = [[0, -0.3], [0.2, -0.3], [0.245, -0.26], [0.25, 0.0], [0.22, 0.12], [0.12, 0.2], [0.075, 0.22], [0.075, 0.26], [0, 0.26]];
    g.add(mesh(lathe(body), glass('#ffd6e7')));
    g.add(mesh(lathe([[0, -0.27], [0.2, -0.27], [0.215, -0.24], [0.22, 0.02], [0, 0.02]]), liquid('#fb7185')));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.012, 0.5, 16), glass('#ffffff', { thick: 0.05 }), 0, -0.02, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.11, 32), GOLD(), 0, 0.3, 0));
    const bulb = mesh(new THREE.SphereGeometry(0.095, 32, 24), gloss('#c084fc'), 0, 0.44, 0);
    bulb.scale.set(1, 1.45, 1);
    g.add(bulb);
    return g;
  },

  shampoo() {
    const g = new THREE.Group();
    const body = [[0, -0.42], [0.2, -0.42], [0.235, -0.37], [0.235, 0.2], [0.19, 0.31], [0.09, 0.37], [0, 0.37]];
    g.add(mesh(lathe(body), glass('#ede9fe')));
    g.add(mesh(lathe([[0, -0.39], [0.2, -0.39], [0.21, -0.35], [0.21, 0.08], [0, 0.08]]), liquid('#a855f7')));
    g.add(mesh(new THREE.CylinderGeometry(0.1, 0.115, 0.17, 40), gloss('#f9a8d4'), 0, 0.45, 0));
    g.add(mesh(new THREE.BoxGeometry(0.12, 0.03, 0.1), gloss('#f472b6'), 0.02, 0.545, 0));
    g.rotation.y = 0.3;
    return g;
  },

  tube() {
    const g = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.17, 0.17, 0.66, 48, 24);
    const p = geo.getAttribute('position');
    for (let i = 0; i < p.count; i++) {
      const t = Math.min(1, Math.max(0, (p.getY(i) + 0.33) / 0.66));
      p.setX(i, p.getX(i) * (1 + 0.28 * t));
      p.setZ(i, p.getZ(i) * (1 - 0.86 * Math.pow(t, 1.4)));
    }
    geo.computeVertexNormals();
    g.add(mesh(geo, pearl('#f9b4d2')));
    g.add(mesh(new THREE.BoxGeometry(0.46, 0.06, 0.035), pearl('#f9b4d2'), 0, 0.35, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.12, 0.15, 0.15, 40), GOLD(), 0, -0.405, 0));
    g.rotation.set(0.1, -0.4, 0.15);
    return g;
  },

  perfume() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.3, 0.35, 0.44, 6), glass('#fbcfe8', { flat: true, thick: 0.9 }), 0, -0.14, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.22, 0.26, 0.3, 6), liquid('#f472b6'), 0, -0.17, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.08, 24), GOLD(), 0, 0.12, 0));
    g.add(mesh(new THREE.TorusGeometry(0.075, 0.018, 10, 32), GOLD(), 0, 0.165, 0).rotateX(Math.PI / 2));
    const capMat = once('perfumeCap', () => new THREE.MeshPhysicalMaterial({ color: '#c4b5fd', roughness: 0.08, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.7, flatShading: true }));
    const cap = mesh(new THREE.IcosahedronGeometry(0.17, 0), capMat, 0, 0.31, 0);
    cap.scale.set(1, 1.15, 1);
    g.add(cap);
    g.rotation.y = 0.25;
    return g;
  },

  pump() {
    const g = new THREE.Group();
    const body = [[0, -0.34], [0.22, -0.34], [0.245, -0.3], [0.245, 0.14], [0.2, 0.22], [0.09, 0.27], [0, 0.27]];
    g.add(mesh(lathe(body), glass('#fce7f3', { rough: 0.3 })));
    g.add(mesh(lathe([[0, -0.31], [0.21, -0.31], [0.22, -0.27], [0.22, 0.05], [0, 0.05]]), liquid('#f9a8d4')));
    g.add(mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.08, 32), GOLD(), 0, 0.3, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 16), GOLD(), 0, 0.39, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 32), GOLD(), 0, 0.47, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 16), GOLD(), 0.1, 0.48, 0).rotateZ(Math.PI / 2));
    g.rotation.y = -0.5;
    return g;
  },

  toothbrush() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CapsuleGeometry(0.055, 0.66, 8, 24), glass('#e9d5ff'), 0, -0.12, 0));
    g.add(mesh(new THREE.CapsuleGeometry(0.026, 0.6, 6, 16), gloss('#f472b6'), 0, -0.12, 0));
    g.add(mesh(new THREE.BoxGeometry(0.11, 0.2, 0.05), gloss('#f9a8d4'), 0, 0.33, 0.01));
    const bristle = new THREE.CylinderGeometry(0.012, 0.012, 0.11, 8);
    bristle.rotateX(Math.PI / 2);
    const tufts = new THREE.InstancedMesh(bristle, gloss('#f0fdfa'), 18);
    const m = new THREE.Matrix4();
    let n = 0;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 3; c++) tufts.setMatrixAt(n++, m.makeTranslation(-0.032 + c * 0.032, 0.255 + r * 0.03, 0.085));
    g.add(tufts);
    g.rotation.set(0.25, -0.5, -0.35);
    return g;
  },

  lotus() {
    const g = new THREE.Group();
    const petal = new THREE.SphereGeometry(0.5, 28, 16);
    petal.scale(0.15, 0.045, 0.34);
    petal.translate(0, 0, 0.3);
    const layers = [
      { n: 8, tilt: 0.42, tint: '#fbcfe8', off: 0 },
      { n: 6, tilt: 0.95, tint: '#f5d0fe', off: 0.4 },
      { n: 5, tilt: 1.3, tint: '#fda4af', off: 0.2 },
    ];
    for (const L of layers) {
      for (let i = 0; i < L.n; i++) {
        const pivot = new THREE.Group();
        pivot.rotation.y = (i / L.n) * Math.PI * 2 + L.off;
        const p = new THREE.Mesh(petal, pearl(L.tint));
        p.rotation.x = -L.tilt;
        pivot.add(p);
        g.add(pivot);
      }
    }
    g.add(mesh(new THREE.SphereGeometry(0.075, 24, 16), GOLD(), 0, 0.06, 0));
    g.rotation.x = 0.45;
    return g;
  },

  razor() {
    const g = new THREE.Group();
    g.add(mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.72, 32), glass('#ddd6fe'), 0, -0.14, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.025, 0.03, 0.68, 16), GOLD(), 0, -0.14, 0));
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.08, 24), GOLD(), 0, 0.26, 0));
    g.add(mesh(new THREE.BoxGeometry(0.42, 0.13, 0.08), gloss('#f472b6'), 0, 0.34, 0));
    for (let i = 0; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(0.38, 0.012, 0.01), SILVER(), 0, 0.31 + i * 0.03, 0.045));
    g.rotation.set(0.2, -0.45, 0.32);
    return g;
  },
};

/** Builds one category object, normalised: centred on the origin, largest side `size` units. */
export function buildObject(shape, size = 0.9) {
  const inner = (builders[shape] || builders.perfume)();
  const outer = new THREE.Group();
  outer.add(inner);
  const box = new THREE.Box3().setFromObject(inner);
  const dim = box.getSize(new THREE.Vector3());
  const s = size / Math.max(dim.x, dim.y, dim.z);
  inner.scale.multiplyScalar(s);
  const centre = box.getCenter(new THREE.Vector3()).multiplyScalar(s);
  inner.position.sub(centre);
  return outer;
}
