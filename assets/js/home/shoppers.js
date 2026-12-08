// Three shoppers inside the shop, seen through the glass from the street: chic rose-gold mannequins in
// boutique clothes. They walk between the tables and the window displays, stop, look, pick something up,
// and walk on — enough life to make the shop feel open. Built from simple shapes, animated by hand
// (no model files). They exist only for the street view and are freed when the visitor walks in.
import * as THREE from 'three';
import { rng } from '../shared/utils.js';

const UP = new THREE.Vector3(0, 1, 0);

function lathe(pts, seg = 14) {
  return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
}
const limb = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8).translate(0, -len / 2 - r * 0.4, 0);

/**
 * One figure. Faces +z; its parts are joints that walk() and pose() turn.
 * style: 'dress' | 'suit'
 */
function figure({ skin, cloth, accent, style, bag }) {
  const root = new THREE.Group();
  const hips = new THREE.Group();
  hips.position.y = 0.94;
  root.add(hips);

  // torso: waist to shoulders, a little flattened front to back
  const torso = new THREE.Mesh(
    lathe([[0.001, 0], [0.13, 0], [0.118, 0.12], [0.15, 0.3], [0.16, 0.44], [0.12, 0.52], [0.05, 0.55], [0.001, 0.56]]),
    style === 'dress' ? cloth : accent,
  );
  torso.scale.set(1.12, 1, 0.72);
  const chest = new THREE.Group();
  chest.position.y = 0.04;
  hips.add(chest);
  chest.add(torso);
  // pelvis
  const pelvis = new THREE.Mesh(lathe([[0.001, -0.14], [0.12, -0.13], [0.15, -0.06], [0.135, 0.04], [0.001, 0.05]]), style === 'dress' ? cloth : cloth);
  pelvis.scale.set(1.1, 1, 0.78);
  hips.add(pelvis);
  if (style === 'dress') {
    // a flared skirt to just below the knee
    const skirt = new THREE.Mesh(lathe([[0.135, 0.02], [0.17, -0.18], [0.25, -0.48], [0.3, -0.56], [0.001, -0.56]], 18), cloth);
    skirt.scale.set(1, 1, 0.85);
    hips.add(skirt);
  }

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.042, 0.1, 10), skin);
  neck.position.y = 0.6;
  chest.add(neck);
  const head = new THREE.Group();
  head.position.y = 0.66;
  chest.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.1, 18, 14), skin);
  skull.scale.set(0.82, 1.08, 0.95);
  skull.position.y = 0.09;
  head.add(skull);
  // a sleek bun for the dresses, a short cap of hair for the suit
  const hair = new THREE.Mesh(new THREE.SphereGeometry(style === 'dress' ? 0.055 : 0.104, 14, 10), accent);
  if (style === 'dress') hair.position.set(0, 0.16, -0.08);
  else {
    hair.scale.set(0.84, 0.7, 0.98);
    hair.position.set(0, 0.14, -0.01);
  }
  head.add(hair);

  const arms = [-1, 1].map((s) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(s * 0.19, 0.48, 0);
    chest.add(shoulder);
    const upper = new THREE.Mesh(limb(0.038, 0.24), style === 'dress' ? skin : accent);
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    elbow.add(new THREE.Mesh(limb(0.032, 0.22), skin));
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin);
    hand.scale.set(0.8, 1.25, 0.5);
    hand.position.y = -0.3;
    elbow.add(hand);
    return { shoulder, elbow, hand, s };
  });
  arms.forEach(({ shoulder }) => (shoulder.rotation.z = 0));

  const legs = [-1, 1].map((s) => {
    const hip = new THREE.Group();
    hip.position.set(s * 0.085, -0.08, 0);
    hips.add(hip);
    hip.add(new THREE.Mesh(limb(0.058, 0.34), style === 'dress' ? skin : cloth));
    const knee = new THREE.Group();
    knee.position.y = -0.44;
    hip.add(knee);
    knee.add(new THREE.Mesh(limb(0.045, 0.33), style === 'dress' ? skin : cloth));
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.06, 0.2).translate(0, -0.03, 0.04), accent);
    foot.position.y = -0.42;
    knee.add(foot);
    return { hip, knee, foot, s };
  });

  // a shopping bag in the left hand: pink, gold handles
  if (bag) {
    const b = new THREE.Group();
    b.add(new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.3, 0.1).translate(0, -0.2, 0), bag));
    b.add(new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.006, 4, 12, Math.PI), accent));
    b.position.y = -0.02;
    arms[0].hand.add(b);
  }

  return { root, hips, chest, head, arms, legs };
}

/**
 * @param {object} o
 * @param {THREE.Object3D} o.parent
 * @param {{x:number, z:number}[]} o.tables  round tables (stop and pick up from them, walk round them)
 * @param {{x:number, z:number}[]} o.windows window displays (seen from behind)
 * @param {{x0:number,x1:number,z0:number,z1:number}} o.area where they may walk
 */
export function createShoppers({ parent, tables, windows, area }) {
  const group = new THREE.Group();
  parent.add(group);
  // rose-gold: it stands out against the pale shop and matches its gold trim
  const skin = new THREE.MeshStandardMaterial({ color: '#e2b494', roughness: 0.28, metalness: 0.55, envMapIntensity: 1.2 });
  const mats = (c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, envMapIntensity: 0.6 });
  const LOOKS = [
    { cloth: mats('#b5179e'), accent: mats('#2b1630'), style: 'dress', bag: null },
    { cloth: mats('#7b2cbf'), accent: mats('#f3c2a6'), style: 'dress', bag: mats('#ff7eb6') },
    { cloth: mats('#2b1630'), accent: mats('#f2c4d0'), style: 'suit', bag: null },
  ];

  // stops: where to stand, what to look at, what to do there
  const T = tables;
  const W = windows;
  const near = (p, dx, dz) => new THREE.Vector3(p.x + dx, 0, p.z + dz);
  const ROUTES = [
    [
      { at: near(T[0], -0.95, -0.55), look: T[0], act: 'pick', stay: 3.4 },
      { at: near(W[1], -0.6, -1.1), look: { x: W[1].x - 0.4, z: W[1].z + 1 }, act: 'look', stay: 2.6 },
      { at: new THREE.Vector3(0.6, 0, area.z1 - 2.6), look: { x: -3, z: area.z0 - 4 }, act: 'look', stay: 2.2 },
    ],
    [
      { at: near(T[1], 0.95, -0.5), look: T[1], act: 'pick', stay: 3.8 },
      { at: new THREE.Vector3(-0.7, 0, area.z1 - 1.4), look: { x: 2, z: area.z0 - 6 }, act: 'look', stay: 2.0 },
      { at: near(W[0], 0.7, -1.1), look: { x: W[0].x + 0.3, z: W[0].z + 1 }, act: 'look', stay: 2.8 },
    ],
    [
      { at: new THREE.Vector3(4.2, 0, area.z1 - 1.5), look: { x: 4.6, z: area.z1 + 1 }, act: 'look', stay: 2.4 },
      { at: near(T[1], 0.2, 0.95), look: T[1], act: 'pick', stay: 3.0 },
      { at: near(T[0], -0.3, 0.95), look: T[0], act: 'pick', stay: 2.6 },
      { at: new THREE.Vector3(-0.4, 0, area.z0 + 3.2), look: { x: 0, z: area.z1 + 2 }, act: 'look', stay: 1.8 },
    ],
  ];
  const START = [0.25, 1.1, 0.55]; // how far along their first walk each one starts

  const obstacles = tables.map((t) => ({ x: t.x, z: t.z, r: 1.05 }));
  const people = LOOKS.map((look, i) => {
    const f = figure({ skin, ...look });
    group.add(f.root);
    const route = ROUTES[i];
    const prev = route[route.length - 1].at;
    const p = {
      f,
      route,
      stop: 0,
      pos: prev.clone().lerp(route[0].at, START[i]),
      yaw: 0,
      phase: i * 1.7,
      state: 'walk',
      timer: 0,
      pick: 0, // 0..1 arm reaching
      speed: 0.85 + i * 0.07,
      r: rng(31 + i),
    };
    p.yaw = Math.atan2(route[0].at.x - p.pos.x, route[0].at.z - p.pos.z);
    obstacles.push(p.self = { x: 0, z: 0, r: 0.45, who: p });
    return p;
  });

  const dir = new THREE.Vector3();
  const side = new THREE.Vector3();
  const turnTo = (p, target, dt, k = 5) => {
    let d = target - p.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.yaw += d * Math.min(1, dt * k);
    return Math.abs(d);
  };

  function pose(p, walk, dt) {
    const { f } = p;
    const sw = Math.sin(p.phase);
    const a = walk; // 0 standing → 1 walking
    f.legs.forEach(({ hip, knee, s }) => {
      const ph = s < 0 ? sw : -sw;
      hip.rotation.x = -ph * 0.42 * a;
      knee.rotation.x = Math.max(0, Math.sin(p.phase * (s < 0 ? 1 : -1) - 1.3)) * 0.75 * a;
    });
    f.hips.position.y = 0.94 + Math.abs(Math.cos(p.phase)) * 0.022 * a - 0.01;
    f.hips.rotation.y = sw * 0.07 * a;
    f.chest.rotation.y = -sw * 0.1 * a;
    f.arms.forEach(({ shoulder, elbow, s }) => {
      const ph = s < 0 ? -sw : sw;
      let rx = ph * 0.32 * a;
      let ex = -0.18 - 0.12 * a;
      // the right hand reaches to the table and lifts something up to look at
      if (s > 0 && p.pick > 0) {
        const k = p.pick;
        rx = THREE.MathUtils.lerp(rx, -0.95, k);
        ex = THREE.MathUtils.lerp(ex, -1.05, k);
      }
      // the bag hand hangs a bit away from the body
      shoulder.rotation.set(rx, 0, s * (0.08 + (s < 0 && f.arms[0].hand.children.length ? 0.1 : 0)));
      elbow.rotation.x = ex;
    });
    f.head.rotation.x = 0.06 + 0.3 * p.pick + (walk < 0.5 ? 0.08 : 0);
    f.root.position.copy(p.pos);
    f.root.rotation.y = p.yaw;
    void dt;
  }

  function step(p, dt) {
    const stop = p.route[p.stop];
    if (p.state === 'walk') {
      dir.subVectors(stop.at, p.pos).setY(0);
      const dist = dir.length();
      if (dist < 0.12) {
        p.state = 'arrive';
        p.timer = 0;
      } else {
        dir.divideScalar(dist);
        // steer round tables and the others
        for (const o of obstacles) {
          if (o.who === p) continue;
          const ox = o.x - p.pos.x;
          const oz = o.z - p.pos.z;
          const ahead = ox * dir.x + oz * dir.z;
          if (ahead < 0 || ahead > 1.8) continue;
          side.set(-dir.z, 0, dir.x);
          const lat = ox * side.x + oz * side.z;
          const need = o.r + 0.35 - Math.abs(lat);
          if (need > 0 && Math.hypot(ox, oz) < dist + 0.2) dir.addScaledVector(side, -Math.sign(lat || 1) * need * 1.6);
        }
        dir.normalize();
        turnTo(p, Math.atan2(dir.x, dir.z), dt, 4);
        const v = p.speed * Math.min(1, dist / 0.6 + 0.35);
        p.pos.x += Math.sin(p.yaw) * v * dt;
        p.pos.z += Math.cos(p.yaw) * v * dt;
        p.pos.x = THREE.MathUtils.clamp(p.pos.x, area.x0, area.x1);
        p.pos.z = THREE.MathUtils.clamp(p.pos.z, area.z0, area.z1);
        p.phase += (v / 0.62) * Math.PI * dt;
      }
      p.walk = Math.min(1, (p.walk ?? 1) + dt * 4);
    } else {
      p.walk = Math.max(0, (p.walk ?? 0) - dt * 3);
      if (p.walk > 0) p.phase += dt * 4; // finish the stride
      const off = turnTo(p, Math.atan2(stop.look.x - p.pos.x, stop.look.z - p.pos.z), dt, 3);
      if (p.state === 'arrive' && off < 0.15) {
        p.state = 'stay';
        p.timer = 0;
      }
      if (p.state === 'stay') {
        p.timer += dt;
        const stay = stop.stay;
        if (stop.act === 'pick') {
          // reach (0.4 s in), hold it up and look, put it back before leaving
          const t = p.timer;
          p.pick = THREE.MathUtils.clamp(Math.min((t - 0.4) / 0.6, (stay - 0.3 - t) / 0.6), 0, 1);
          p.pick = p.pick * p.pick * (3 - 2 * p.pick);
        }
        if (p.timer > stay) {
          p.pick = 0;
          p.stop = (p.stop + 1) % p.route.length;
          p.state = 'walk';
        }
      }
    }
    p.self.x = p.pos.x;
    p.self.z = p.pos.z;
    pose(p, p.walk ?? 1, dt);
  }

  people.forEach((p) => pose(p, 1, 0));

  return {
    group,
    update(dt) {
      dt = Math.min(dt, 0.05);
      for (const p of people) step(p, dt);
    },
    dispose() {
      parent.remove(group);
      group.traverse((o) => o.geometry?.dispose());
      skin.dispose();
      for (const l of LOOKS) for (const m of [l.cloth, l.accent, l.bag]) m?.dispose();
    },
  };
}
