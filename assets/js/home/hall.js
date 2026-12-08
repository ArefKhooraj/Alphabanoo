// The Bright Boutique: a light marble floor, blush panelled walls, three long aisles of white shelving with gold
// trim stocked with thousands of products, a framed sign over each aisle and the brand halo-lit on the far wall.
//
//   x: the three aisles are centred on x = +A (makeup, right), 0 (care), −A (hygiene, left) — RTL reading order
//   z: shelving runs from z = 0 into the distance; the entrance (directory boards, camera) is at z > 0
//
// Each aisle's first two bays on either side are its four categories; one shelf row per sub-category, top down.
import * as THREE from 'three';
import { haloText, hangingSign, wallTexture, fasciaSign, floorTexture, glowTexture, stripGlowTexture, shelfLightTexture, priceRailTexture, posterTexture, offersPoster, yaldaPoster, rowGlowTexture } from './textures.js';
import { createStock, stockShape, SHAPES, BODY_COLORS, CAP_COLORS } from './stock.js';
import { rng, hashStr } from '../shared/utils.js';
import { mergeStatic } from './merge.js';

export const DIM = {
  A: 5.4, // aisle pitch
  GD: 0.9, // gondola depth
  BL: 3, // bay length
  NB: 5, // bays per run
  ROWS: [0.3, 0.86, 1.42, 1.98, 2.54, 3.1],
  PANEL_H: 3.6,
  CEIL: 7.4,
  zT: 1.7, // directory boards
  FAR: -18,
  FRONT: 19, // the shop front: the street facade stands here (see street.js)
};

export function createHall({ scene, catalog, tier = 'high', season = null }) {
  // products stand two deep; the back row is only drawn for the shelves right next to the camera (see stock.js)
  const deep = true;
  const { A, GD, BL, NB, ROWS, PANEL_H, CEIL, FAR } = DIM;
  const L = NB * BL;
  const root = new THREE.Group();
  scene.add(root);
  const groups = catalog.groups;
  const aisleX = (g) => (1 - g) * A;

  // ---------- shared materials ----------
  const lacquer = new THREE.MeshStandardMaterial({ color: '#f7f1ec', roughness: 0.28, metalness: 0 });
  const boardMat = new THREE.MeshStandardMaterial({ color: '#fbf8f5', roughness: 0.2, metalness: 0 });
  const gold = new THREE.MeshStandardMaterial({ color: '#e6c27a', roughness: 0.26, metalness: 1 });
  const panelMat = new THREE.MeshStandardMaterial({ color: '#f5e4e6', roughness: 0.55, emissive: '#ffffff', emissiveIntensity: 0 });
  const shelfLight = shelfLightTexture(ROWS, PANEL_H);
  panelMat.emissiveMap = shelfLight.clone();
  panelMat.emissiveMap.wrapS = THREE.RepeatWrapping;
  panelMat.emissiveMap.repeat.set(NB, 1);
  panelMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
      // fine vertical fluting, as on boutique wall panels
      float fx = vEmissiveMapUv.x * 90.0;
      float rib = 0.5 + 0.5 * cos(fx * 6.2831853);
      float aa = clamp(1.0 - fwidth(fx) * 1.5, 0.0, 1.0);
      rib = mix(0.5, rib, aa);
      diffuseColor.rgb *= 0.9 + 0.1 * rib;
      totalEmissiveRadiance *= 0.85 + 0.15 * rib;`,
    );
  };
  panelMat.customProgramCacheKey = () => 'fluted';
  const glow = glowTexture();
  const stripGlow = stripGlowTexture();

  // ---------- emissive instances, all driven by the light state ----------
  // every lamp has a depth (0 at the entrance → 1 at the back) so the lights can come on front to back
  const lamps = [];
  function lampSet(geo, { additive = false, map = null, opacity = 1 } = {}) {
    const items = [];
    const mat = new THREE.MeshBasicMaterial({
      color: '#ffffff',
      toneMapped: false,
      map,
      transparent: additive,
      opacity,
      depthWrite: !additive,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    const set = { geo, mat, items, mesh: null };
    set.add = (matrix, color, depth, bay = null) => items.push({ matrix: matrix.clone(), color: new THREE.Color(color), depth, bay, seed: Math.random() });
    lamps.push(set);
    return set;
  }
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3(1, 1, 1);
  const place = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => m4.compose(v3.set(x, y, z), q.setFromEuler(new THREE.Euler(0, ry, 0)), s3.set(sx, sy, sz));
  const placeFlat = (x, y, z, sx, sz) => m4.compose(v3.set(x, y, z), q.setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), s3.set(sx, sz, 1));
  const depthOf = (z) => THREE.MathUtils.clamp((DIM.zT + 2 - z) / (DIM.zT + 2 - FAR), 0, 1);

  const ledStrips = lampSet(new THREE.BoxGeometry(1, 1, 1));
  const ceilStrips = lampSet(new THREE.BoxGeometry(1, 1, 1));
  const halos = lampSet(new THREE.PlaneGeometry(1, 1), { additive: true, map: glow, opacity: 0.22 });
  const floorLines = lampSet(new THREE.PlaneGeometry(1, 1), { additive: true, map: stripGlow, opacity: 0.35 });

  // ---------- floor, ceiling, walls ----------
  const floorTex = floorTexture();
  const FW = 2 * (1.5 * A + GD / 2 + 0.05);
  const FL = DIM.FRONT + 24; // from behind the back wall to the shop front
  floorTex.repeat.set(FW / 2.4, FL / 2.4); // 1.2 m slabs
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(FW, FL),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.16, metalness: 0, envMapIntensity: 0.35 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, DIM.FRONT - FL / 2);
  scene.add(floor);
  // soft shade on the floor where it meets the shelving and the walls
  const shadeMat = new THREE.MeshBasicMaterial({ color: '#3a2228', map: stripGlow, transparent: true, opacity: 0.32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 });
  const shade = (x, z, w, l) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), shadeMat);
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = Math.PI / 2;
    m.position.set(x, 0.003, z);
    m.scale.set(l, w, 1);
    root.add(m);
  };

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(FW, FL), new THREE.MeshStandardMaterial({ color: '#fbf7f4', roughness: 0.9 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, CEIL, DIM.FRONT - FL / 2);
  root.add(ceiling);

  const wallTex = wallTexture({ height: CEIL, panel: A / 2 });
  wallTex.repeat.set(FL / (A / 2), 1);
  const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, roughness: 0.85 });
  const backTex = wallTex.clone();
  backTex.repeat.set(FW / (A / 2), 1);
  for (const s of [-1, 1]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(FL, CEIL), wallMat);
    wall.rotation.y = -s * Math.PI / 2;
    wall.position.set(s * FW / 2, CEIL / 2, DIM.FRONT - FL / 2);
    root.add(wall);
    // wall washers: warm light grazing each wall from the ceiling cove
    for (let z = 4; z > FAR; z -= 3) {
      ledStrips.add(place(s * (FW / 2 - 0.02), CEIL - 0.3, z - 1.5, 0, 0.02, 0.03, 2.9), '#fff1e2', depthOf(z));
      halos.add(m4.compose(v3.set(s * (FW / 2 - 0.03), CEIL - 1.3, z - 1.5), q.setFromEuler(new THREE.Euler(0, -s * Math.PI / 2, 0)), s3.set(3.2, 2.6, 1)), '#ffe6cf', depthOf(z));
    }
  }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(FW, CEIL), new THREE.MeshStandardMaterial({ map: backTex, roughness: 0.85 }));
  back.position.set(0, CEIL / 2, FAR);
  root.add(back);

  // the brand halo-lit on the far wall: little fog, so it stays crisp at the end of the hall
  const brandSign = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 2),
    new THREE.MeshBasicMaterial({ map: haloText('Alphabano', { size: 150, sub: 'BEAUTY  BOUTIQUE', subSize: 40 }), transparent: true, depthWrite: false, fog: false, toneMapped: false, color: '#000000' }),
  );
  brandSign.position.set(0, 5.4, FAR + 0.05);
  root.add(brandSign);

  // ceiling light lines along each aisle and across the entrance
  for (let g = 0; g < 3; g++) {
    const x = aisleX(g);
    for (let z = 6; z > FAR + 1; z -= 3) {
      ceilStrips.add(place(x, CEIL - 0.03, z - 1.3, 0, 0.22, 0.04, 2.5), '#fff6ec', depthOf(z));
      halos.add(placeFlat(x, CEIL - 0.06, z - 1.3, 1.1, 3.2).multiply(new THREE.Matrix4().makeRotationX(Math.PI)), '#fff0e0', depthOf(z));
    }
  }

  // coffered ceiling: beams on a 2.7 m grid
  const beamMat = new THREE.MeshStandardMaterial({ color: '#f6f0eb', roughness: 0.8 });
  const beams = [];
  for (let x = -FW / 2 + 0.3; x <= FW / 2; x += A / 2) beams.push(place(x, CEIL - 0.12, DIM.FRONT - FL / 2, 0, 0.12, 0.24, FL).clone());
  for (let z = 14; z > FAR; z -= A / 2) beams.push(place(0, CEIL - 0.12, z, 0, FW, 0.24, 0.12).clone());
  const pools = lampSet(new THREE.PlaneGeometry(1, 1), { additive: true, map: glow, opacity: 0.1 });
  const downs = lampSet(new THREE.CircleGeometry(0.11, 20));
  for (let x = -FW / 2 + 0.3 + A / 4; x < FW / 2; x += A / 2)
    for (let z = 14 - A / 4; z > 2.4; z -= A / 2) {
      downs.add(m4.compose(v3.set(x, CEIL - 0.005, z), q.setFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), s3.set(1, 1, 1)), '#fff8ef', 0.0);
      pools.add(placeFlat(x, 0.004, z, 2.6, 2.6), '#ffe9d4', 0.0);
    }

  // columns along the walls in the entrance area: white stone with a gold inlay
  const colMat = new THREE.MeshStandardMaterial({ color: '#f4eee9', roughness: 0.3, metalness: 0 });
  for (const s of [-1, 1])
    for (const z of [3.2, 9.6]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.7, CEIL, 0.7), colMat);
      col.position.set(s * (FW / 2 - 0.35), CEIL / 2, z);
      root.add(col);
      ledStrips.add(place(s * (FW / 2 - 0.7) - s * 0.002, CEIL / 2, z, 0, 0.01, CEIL - 0.6, 0.05), '#f2cf8c', 0.0);
      shade(s * (FW / 2 - 0.8), z, 0.6, 1.2);
    }

  // light pools on the floor along each aisle
  for (let g = 0; g < 3; g++) floorLines.add(placeFlat(aisleX(g), 0.006, -L / 2 + 0.5, 3.2, L + 4), '#3a2c24', 0.25);

  // ---------- aisle signs ----------
  const signBox = new THREE.BoxGeometry(3.6, 0.9, 0.08);
  const aisleSigns = groups.map((grp, g) => {
    const sign = new THREE.Mesh(signBox, [lacquer, lacquer, lacquer, lacquer, new THREE.MeshBasicMaterial({ map: hangingSign(grp.name, grp.en), toneMapped: false, color: '#000000' }), lacquer]);
    sign.position.set(aisleX(g), 5.75, -1.4);
    root.add(sign);
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, CEIL - 6.2, 4), gold);
    for (const dx of [-1.5, 1.5]) {
      const c = cable.clone();
      c.position.set(aisleX(g) + dx, (CEIL + 6.2) / 2, -1.4);
      root.add(c);
    }
    return sign;
  });

  // ---------- shelving ----------
  const stock = createStock({ tier, layer: 1 });
  root.add(stock.group);
  const boards = [];
  const rails = [];
  const uprights = [];
  const bays = [];
  const runs = [-1.5, -0.5, 0.5, 1.5].map((k) => k * A);

  const unlitSign = new THREE.MeshBasicMaterial({ map: fasciaSign(''), toneMapped: false, color: '#ffffff' });
  for (const rx of runs) {
    const outer = Math.abs(rx) > A;
    const normals = outer ? [-Math.sign(rx)] : [-1, 1];
    // the run's body, header and plinth
    const body = new THREE.Mesh(new THREE.BoxGeometry(GD, PANEL_H + 0.5, L), lacquer);
    body.position.set(rx, (PANEL_H + 0.5) / 2, -L / 2);
    root.add(body);
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(outer ? GD + 0.44 : GD + 0.88, 0.3, L), lacquer);
    plinth.position.set(outer ? rx - Math.sign(rx) * 0.22 : rx, 0.15, -L / 2);
    root.add(plinth);
    // gold edges on the end caps facing the entrance
    for (const n of normals) {
      const edge = new THREE.Mesh(new THREE.BoxGeometry(0.035, PANEL_H + 0.5, 0.035), gold);
      edge.position.set(rx + n * (GD / 2 - 0.01), (PANEL_H + 0.5) / 2, 0.01);
      root.add(edge);
    }

    for (const n of normals) {
      const fx = rx + n * (GD / 2);
      const ag = Math.round(1 - (rx + (n * A) / 2) / A); // group served by this face
      const grp = groups[ag];
      const right = n < 0; // right-hand face of its aisle, seen from the entrance

      const panel = new THREE.Mesh(new THREE.PlaneGeometry(L, PANEL_H), panelMat);
      panel.position.set(fx + n * 0.002, PANEL_H / 2, -L / 2);
      panel.rotation.y = (n * Math.PI) / 2;
      root.add(panel);
      floorLines.add(placeFlat(fx + n * 0.62, 0.008, -L / 2, 0.5, L), '#2a1d18', 0.1);
      ledStrips.add(place(fx + n * 0.44, 0.012, -L / 2, 0, 0.015, 0.015, L), '#ffe2c4', 0.1);

      for (let k = 0; k < NB; k++) {
        const zc = -(k + 0.5) * BL;
        const catIdx = k < 2 ? (right ? k : 2 + k) : -1;
        const cat = catIdx >= 0 ? grp.categories[catIdx] : null;
        const r = rng(hashStr(`${rx}${n}${k}`));
        const bay = cat ? { id: cat.id, cat, group: grp, g: ag, aisleX: aisleX(ag), n, faceX: fx, zc, rows: ROWS.map((y, ri) => ({ y, items: [], front: [], lift: 0, sub: cat.subs[ROWS.length - 1 - ri]?.id || '' })) } : null;
        if (bay) bays.push(bay);

        // header sign
        let signMat = unlitSign;
        if (bay) {
          signMat = new THREE.MeshBasicMaterial({ map: fasciaSign(cat.name), toneMapped: false, color: '#555555' });
          bay.signMat = signMat;
        }
        const sign = new THREE.Mesh(new THREE.PlaneGeometry(BL - 0.1, 0.42), signMat);
        sign.position.set(fx + n * 0.006, PANEL_H + 0.25, zc);
        sign.rotation.y = (n * Math.PI) / 2;
        root.add(sign);

        const d = depthOf(zc);
        for (let z of [zc + BL / 2]) uprights.push(place(fx + n * 0.22, PANEL_H / 2, z, 0, 0.44, PANEL_H, 0.035).clone());
        if (k === NB - 1) uprights.push(place(fx + n * 0.22, PANEL_H / 2, zc - BL / 2, 0, 0.44, PANEL_H, 0.035).clone());

        // shelf rows: board, the LED under its lip, and the products
        const subs = cat ? cat.subs : null;
        const pool = grp.categories.flatMap((c) => [c.shape, ...c.subs.map((s) => s.shape2d)]);
        ROWS.forEach((y, ri) => {
          boards.push(place(fx + n * 0.21, y, zc, 0, 0.42, 0.03, BL - 0.05).clone());
          const ledY = (ROWS[ri + 1] ?? PANEL_H) - 0.042;
          rails.push(m4.compose(v3.set(fx + n * 0.424, y - 0.004, zc), q.setFromEuler(new THREE.Euler(0, (n * Math.PI) / 2, 0)), s3.set(BL - 0.06, 0.03, 1)).clone());
          ledStrips.add(place(fx + n * 0.41, ledY, zc, 0, 0.012, 0.012, BL - 0.06), '#fff0de', d, bay);

          // which product sits on this row: sub-categories from the top row down
          let shape;
          const subIdx = ROWS.length - 1 - ri;
          if (cat) shape = subIdx < subs.length ? stockShape(subs[subIdx].shape2d, subs[subIdx].id) : stockShape(cat.shape);
          else shape = stockShape(pool[Math.floor(r() * pool.length)]);
          if (!cat && r() < 0.35) shape = stockShape(pool[Math.floor(r() * pool.length)]);
          const w = SHAPES[shape].w;
          let z = zc + BL / 2 - 0.1 - w / 2;
          let left = 0;
          let body;
          let cap;
          let label = 0;
          while (z > zc - BL / 2 + 0.06 + w / 2) {
            if (left-- <= 0) {
              left = 2 + Math.floor(r() * 6);
              body = BODY_COLORS[Math.floor(r() * BODY_COLORS.length)];
              cap = CAP_COLORS[Math.floor(r() * CAP_COLORS.length)];
              label = Math.floor(r() * 64);
            }
            const sc = 0.95 + r() * 0.12;
            const rot = (n > 0 ? Math.PI / 2 : -Math.PI / 2) + (r() - 0.5) * 0.22;
            const front = place(fx + n * (deep ? 0.3 : 0.2) + n * (r() - 0.5) * 0.02, y + 0.015, z, rot, sc, sc, sc);
            const zone = bay?.id ?? `bay${rx}:${n}:${k}`;
            const h = stock.add(shape, front, body, cap, label, zone);
            if (bay) bay.rows[ri].items.push(h), bay.rows[ri].front.push(h);
            // the row behind, slightly out of line; now and then a gap where something sold
            if (deep && r() > 0.06) {
              const back = place(fx + n * 0.13, y + 0.015, z + (r() - 0.5) * 0.02, rot + (r() - 0.5) * 0.3, sc, sc, sc);
              const hb = stock.add(shape, back, body, cap, label, zone, { back: true });
              if (bay) bay.rows[ri].items.push(hb);
            }
            z -= w * sc + 0.018 + r() * 0.012;
          }
        });
      }
    }
  }
  stock.build();
  // the reflection pass and the shadows skip the stock: most of the triangles, little of the look
  stock.group.traverse((o) => {
    o.layers.set(1);
    o.userData.noShadow = true;
  });

  // floor shade along the foot of every shelf run
  for (const rx of runs) for (const n of Math.abs(rx) > A ? [-Math.sign(rx)] : [-1, 1]) shade(rx + n * 0.9, -L / 2, 0.9, L);

  // end-cap posters facing the entrance
  runs.forEach((rx, i) => {
    const poster = new THREE.Mesh(
      new THREE.PlaneGeometry(0.72, 1.44),
      // the inner two face the showcases: the "amazing offer" one (right) and Yalda's (left, in season)
      new THREE.MeshStandardMaterial({ map: i === 2 ? offersPoster() : i === 1 && season === 'yalda' ? yaldaPoster() : posterTexture(i), emissive: '#ffffff', emissiveMap: null, roughness: 0.35 }),
    );
    poster.material.emissiveMap = poster.material.map;
    poster.material.emissiveIntensity = 0.2;
    poster.position.set(rx, 2.15, 0.011);
    root.add(poster);
  });

  const instanced = (geo, mat, list) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.computeBoundingSphere();
    root.add(im);
    return im;
  };
  instanced(new THREE.BoxGeometry(1, 1, 1), boardMat, boards);
  instanced(new THREE.BoxGeometry(1, 1, 1), gold, uprights);
  instanced(new THREE.BoxGeometry(1, 1, 1), beamMat, beams);
  const railTex = priceRailTexture();
  instanced(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: railTex, metalness: 0.55, roughness: 0.3, emissive: '#ffffff', emissiveMap: railTex, emissiveIntensity: 0.12 }), rails);
  // walls, shelf bodies, plinths, gold edges, cables, panels, shades… one draw call per material
  mergeStatic(root);

  for (const set of lamps) {
    set.mesh = new THREE.InstancedMesh(set.geo, set.mat, set.items.length);
    set.items.forEach((it, i) => {
      set.mesh.setMatrixAt(i, it.matrix);
      set.mesh.setColorAt(i, new THREE.Color(0, 0, 0));
    });
    set.mesh.computeBoundingSphere();
    root.add(set.mesh);
  }

  // ---------- focus: a light and a wash on the chosen bay ----------
  const bayLight = new THREE.PointLight('#fff1e4', 0, 7, 1.4);
  scene.add(bayLight);
  const wash = new THREE.Mesh(
    new THREE.PlaneGeometry(BL - 0.1, PANEL_H),
    new THREE.MeshBasicMaterial({ map: shelfLight, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false }),
  );
  wash.visible = false;
  root.add(wash);
  // "found it": a soft light over one shelf row, for the search
  const rowGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(BL - 0.1, 0.5),
    new THREE.MeshBasicMaterial({ map: rowGlowTexture(), color: '#ff8cc4', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0, toneMapped: false }),
  );
  rowGlow.visible = false;
  root.add(rowGlow);

  // ---------- light state ----------
  const state = { on: 0, focus: 0, hover: null, bay: null, dirty: true };
  const col = new THREE.Color();
  function applyLamps() {
    for (const set of lamps) {
      set.items.forEach((it, i) => {
        // each lamp switches on as the wave passes its depth, with a brief flicker
        const x = THREE.MathUtils.clamp((state.on * 1.4 - it.depth) / 0.4, 0, 1);
        let k = x < 1 && x > 0 ? x * (0.55 + 0.45 * Math.round(Math.sin(it.seed * 90 + state.on * 60) * 0.5 + 0.5)) : x;
        if (state.bay) k *= it.bay === state.bay ? 1 + 0.8 * state.focus : 1 - 0.55 * state.focus;
        else if (state.hover && it.bay === state.hover) k *= 1.6;
        set.mesh.setColorAt(i, col.copy(it.color).multiplyScalar(k));
      });
      set.mesh.instanceColor.needsUpdate = true;
    }
    const on = THREE.MathUtils.clamp(state.on, 0, 1);
    panelMat.emissiveIntensity = 0.32 * on * (1 - 0.3 * state.focus);
    // printed and lightbox signs: dim until the lights reach them
    brandSign.material.color.setScalar(0.2 + 0.8 * THREE.MathUtils.clamp(state.on * 1.6 - 0.6, 0, 1));
    aisleSigns.forEach((s, g) => s.material[4].color.setScalar(0.25 + 0.75 * THREE.MathUtils.clamp(state.on * 2 - 0.3 - g * 0.15, 0, 1)));
    unlitSign.color.setScalar(0.35 + 0.6 * on);
    for (const b of bays) {
      let k = 0.35 + 0.6 * on;
      if (state.bay) k *= b === state.bay ? 1.05 : 1 - 0.25 * state.focus;
      else if (b === state.hover) k = 1.05;
      b.signMat.color.setScalar(k);
    }
    if (state.bay) {
      wash.material.opacity = 0.1 * state.focus;
      bayLight.intensity = 5 * state.focus;
    }
    state.dirty = false;
  }

  // ---------- row lift (products step forward when their shelf is pointed at) ----------
  const liftM = new THREE.Matrix4();
  const out = new THREE.Matrix4();
  const lifting = new Map();
  function applyRow(bay, row) {
    const v = row.lift;
    for (const h of row.items) {
      liftM.makeTranslation(bay.n * 0.07 * v, 0.03 * v, 0);
      stock.setMatrix(h, out.multiplyMatrices(liftM, stock.baseMatrix(h)));
    }
  }

  return {
    root,
    floor,
    stock,
    bays,
    aisleX,
    lights: state,
    bay: (id) => bays.find((b) => b.id === id),
    setHover(bay) {
      if (state.hover === bay) return;
      state.hover = bay;
      state.dirty = true;
    },
    setFocusBay(bay) {
      state.bay = bay;
      state.dirty = true;
      if (bay) {
        wash.visible = true;
        wash.position.set(bay.faceX + bay.n * 0.01, PANEL_H / 2, bay.zc);
        wash.rotation.y = (bay.n * Math.PI) / 2;
        bayLight.position.set(bay.faceX + bay.n * 1.7, 2.6, bay.zc);
      } else {
        wash.visible = false;
        bayLight.intensity = 0;
      }
    },
    rowGlow,
    placeRowGlow(bay, ri) {
      rowGlow.visible = true;
      rowGlow.position.set(bay.faceX + bay.n * 0.46, bay.rows[ri].y + 0.17, bay.zc);
      rowGlow.rotation.y = (bay.n * Math.PI) / 2;
    },
    /** v in 0..1; animate row.lift with gsap and call touchRow */
    touchRow(bay, ri) {
      lifting.set(bay.rows[ri], bay);
    },
    get stockCount() {
      return stock.count;
    },
    update() {
      if (state.dirty) applyLamps();
      for (const [row, bay] of lifting) {
        applyRow(bay, row);
        if (row.lift === 0) lifting.delete(row);
      }
    },
  };
}
