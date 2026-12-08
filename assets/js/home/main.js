// Home page: the Alphabano boutique. Page states (body[data-mode]):
//   loading  → the store and the street are being built
//   street   → outside at night: the shop front, its neon, shoppers moving inside; waits for «ورود به فروشگاه»
//   enter    → the doors swing in, the camera walks through and on to the directory
//   hall     → the directory boards with all twelve categories
//   fly      → the camera travels into an aisle, to a showcase, or back out
//   bay      → in front of a category's shelf: one sub-category per shelf row
//   showcase → in front of one of the entrance podiums ("amazing offer", Yalda)
//   product  → a product taken off a shelf or podium, seen up close (quick view)
//
// Performance: frames are drawn only when something changes (camera, hover, an animation); the shelves far from
// the camera are drawn as simple boxes (stock.js); the street and its shoppers are freed once the visitor is in.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createHall, DIM } from './hall.js';
import { createDirectory } from './directory.js';
import { createBayView } from './bay.js';
import { fontsReady } from './textures.js';
import { createFloorReflection } from './reflection.js';
import { createPost } from './post.js';
import { createShowcases, SHOWCASE_Z } from './showcase.js';
import { createQuickView, productAt } from './quickview.js';
import { createSearch } from './search.js';
import { SEASON } from './season.js';
import { hangingPomegranates } from './yalda.js';
import { createStreet, skyTexture } from './street.js';
import { createShoppers } from './shoppers.js';
import { warmUp } from './warmup.js';
import { shareShaders } from '../shared/three/programs.js';
import { createSite } from './site.js';
import { productsFor } from '../shared/products.js';
import { productSVG } from '../shared/illustrations.js';
import { catalog, reducedMotion, store, fa } from '../shared/utils.js';
import { wipeTo, wipeReveal } from '../shared/transition.js';

const gsap = window.gsap;
gsap.ticker.lagSmoothing(0);
const body = document.body;
const canvas = document.getElementById('scene');
const coarse = matchMedia('(pointer: coarse)').matches;
const data = catalog();
// quality: phones and tablets get the light version (no post effects, smaller reflection, lighter shelf detail)
const forced = new URLSearchParams(location.search).get('q');
const tier = forced === 'low' || forced === 'high' ? forced : coarse ? 'low' : 'high';
// once inside, a visitor coming back to the home page in the same visit starts inside the shop
const INSIDE_KEY = 'ab-inside';
const wasInside = (() => {
  try {
    return sessionStorage.getItem(INSIDE_KEY) === '1';
  } catch {
    return false;
  }
})();
const startInside = wasInside || location.hash === '#store';

// cart badge
const cartEl = document.querySelector('.cart-btn');
const cartCount = document.querySelector('.cart-count');
{
  const n = store.get('ab-cart', 0);
  cartCount.textContent = n ? fa(n) : '';
}

// ---------- cart ----------
const toastEl = document.querySelector('.toast');
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => toastEl.classList.remove('show'), 2400);
}
function addToCart(p) {
  const n = store.get('ab-cart', 0) + 1;
  store.set('ab-cart', n);
  cartCount.textContent = fa(n);
  cartEl.classList.remove('bump');
  void cartEl.offsetWidth;
  cartEl.classList.add('bump');
  toast(`«${p.name}» به سبد اضافه شد`);
}

// ---------- the site below the store: offers, best sellers, brands, footer ----------
// filled first, before the 3D store is built: it is plain HTML and needs none of it
createSite({ data, onAdd: addToCart });

// ---------- renderer ----------
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
// neutral tone mapping keeps whites white and the pinks true, as a bright store photographs
renderer.toneMapping = THREE.NeutralToneMapping;
const EXPOSURE = 0.95;
renderer.toneMappingExposure = EXPOSURE;
// soft shadows from the ceiling lights: the store never moves, so the shadow map is drawn once, not every frame.
// Not where shaders compile on the page's own thread (Firefox): shadows make every program ~25% slower to build,
// and that wait is the whole loading screen there. The small baked shadows under the products stay.
const parallelCompile = renderer.extensions.has('KHR_parallel_shader_compile');
renderer.shadowMap.enabled = parallelCompile;
renderer.shadowMap.type = tier === 'high' ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
renderer.shadowMap.autoUpdate = false;
let pixelRatio = Math.min(devicePixelRatio, coarse ? 1.5 : 1.75);
renderer.setPixelRatio(pixelRatio);

const scene = new THREE.Scene();
// the store is enclosed: the sky is only ever seen from the street
scene.background = skyTexture();
scene.fog = new THREE.FogExp2('#f3e9e5', 0.008);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.7;
pmrem.dispose();

const HALL_FOV = 40;
const camera = new THREE.PerspectiveCamera(HALL_FOV, innerWidth / innerHeight, 0.08, 90);

const hemi = new THREE.HemisphereLight('#fff8f0', '#e9d8d2', 1.2);
scene.add(hemi);
const key = new THREE.DirectionalLight('#fff3e6', 1.3);
key.position.set(2.5, 16, 5.5);
key.target.position.set(0, 0, -1.5);
key.castShadow = true;
key.shadow.mapSize.setScalar(tier === 'high' ? 2048 : 1024);
Object.assign(key.shadow.camera, { left: -10, right: 10, top: 18, bottom: -18, near: 2, far: 40 });
key.shadow.bias = -0.0004;
key.shadow.normalBias = 0.02;
key.shadow.radius = 4;
scene.add(key, key.target);

// never wait forever for something that only makes the start nicer
const atMost = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]);

// ---------- world ----------
// timings of the start, for the browser's performance panel: ab:run → ab:fonts → ab:built → ab:compiled → ab:ready
performance.mark('ab:run');
await atMost(fontsReady(), 3000);
performance.mark('ab:fonts');
const hall = createHall({ scene, catalog: data, tier, season: SEASON });
hall.lights.on = 1.5; // the shop is open: lit before anyone walks in
hall.lights.dirty = true;
const labels = document.querySelector('.dir-layer');
let hoverTile = null;
const directory = createDirectory({
  catalog: data,
  aisleX: hall.aisleX,
  layer: labels,
  onHover: (t) => {
    hoverTile = t;
    hall.setHover(t ? hall.bay(t.cat.id) : null);
    wake(700);
  },
  onPick: (t) => go(t.cat.id),
});
hall.root.add(directory.group);
directory.tiles.forEach((t) => (t.show = 1));
directory.tiles[0].board.lit = 1;

// the two entrance showcases, and Yalda's pomegranates hanging over hers
const showcases = createShowcases({ root: hall.root, layer: document.querySelector('.show-layer'), season: SEASON });
if (SEASON === 'yalda') {
  const x = -2.7;
  hangingPomegranates(hall.root, [
    [x - 0.75, 3.55, 0.55, 0.1], [x - 0.38, 3.2, 1.05, 0.09], [x, 3.75, 0.7, 0.11], [x + 0.4, 3.3, 1.15, 0.09],
    [x + 0.78, 3.6, 0.6, 0.1], [x - 0.15, 3.05, 1.35, 0.08], [x + 0.2, 4.1, 0.35, 0.1],
  ]);
  document.querySelector('.street-eyebrow').textContent = 'شب یلدا مبارک · بوتیک زیبایی Alphabano';
}

// polished floor reflection and the camera look (bloom, focus blur, grade)
camera.layers.enable(1);
const reflection = createFloorReflection({ renderer, scene, floor: hall.floor, scale: tier === 'high' ? 0.5 : 0.33, strength: 0.5, blur: 1.3 });

// what casts and what catches the shadows (the turning icons and the stock stay out of it)
for (const obj of [hall.root, directory.group])
  obj.traverse((o) => {
    if (!o.isMesh || o.userData.noShadow || o.material.isMeshBasicMaterial || o.material.isShaderMaterial) return;
    o.castShadow = true;
    o.receiveShadow = true;
  });
hall.floor.receiveShadow = true;
const post = tier === 'high' ? createPost(renderer) : null;
let postOn = !!post; // false on a slow machine: the post pass then only tone-maps (see post.js, lite)

// ---------- the street, and the shoppers inside (only until the visitor walks in) ----------
let street = null;
let shoppers = null;
if (!startInside) {
  street = createStreet({ scene });
  shoppers = createShoppers({
    parent: street.group,
    tables: street.tables,
    windows: street.windows,
    area: { x0: -7.4, x1: 7.4, z0: DIM.FRONT - 9.5, z1: DIM.FRONT - 1.9 },
  });
}

const bayView = createBayView({
  hall,
  ui: document.querySelector('.bay-ui'),
  onBack: () => leaveBay(),
  onChoose: (bay, subId, ri, x, y) => choose(bay, subId, ri, x, y),
});

// ---------- quick view ----------
let qvReturn = 'bay';
let afterQv = null;
const qv = createQuickView({
  scene,
  camera,
  ui: document.querySelector('.qv'),
  post,
  cartEl,
  onAdd: addToCart,
  onClosed: () => {
    setMode(qvReturn);
    const next = afterQv;
    afterQv = null;
    next?.();
  },
});

// which product a shelf item is: its row's sub-category list, in shelf order
const bayPicks = new Map();
function picksOf(bay) {
  if (!bayPicks.has(bay)) {
    const n = new THREE.Vector3(bay.n, 0, 0);
    bayPicks.set(
      bay,
      bay.rows.flatMap((row) => {
        const list = productsFor(bay.cat.id, row.sub);
        return row.front.map((h, i) => ({ stock: hall.stock, h, product: list[i % list.length], normal: n }));
      }),
    );
  }
  return bayPicks.get(bay);
}
const candidates = () => (mode === 'bay' && current ? picksOf(current) : mode === 'showcase' && curShow ? curShow.picks : []);

function openProduct(pick) {
  if (mode !== 'bay' && mode !== 'showcase') return;
  setHoverPick(null);
  qvReturn = mode;
  setMode('product');
  qv.show(pick, frame.wide);
}

// hover: the product steps forward a little and a small label follows the pointer
const tip = document.querySelector('.pick-tip');
let hoverPick = null;
const nudge = new THREE.Matrix4();
function setHoverPick(p, e) {
  if (p !== hoverPick) {
    if (hoverPick) hoverPick.stock.setMatrix(hoverPick.h, hoverPick.stock.baseMatrix(hoverPick.h));
    hoverPick = p;
    if (p) {
      const n = p.normal;
      p.stock.setMatrix(p.h, nudge.makeTranslation(n.x * 0.035, 0.012, n.z * 0.035).multiply(p.stock.baseMatrix(p.h)));
      tip.innerHTML = `<strong>${p.product.name}</strong><span>${fa(p.product.price)} تومان</span>`;
    }
    canvas.style.cursor = p ? 'pointer' : '';
    tip.classList.toggle('show', !!p);
    wake();
  }
  if (p && e) tip.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
}
// outside: the hanging «open» sign on the door is the way in
const signRay = new THREE.Raycaster();
const signNdc = new THREE.Vector2();
let overSign = false;
function onSign(e) {
  if (!street) return false;
  signNdc.set((e.offsetX / innerWidth) * 2 - 1, -(e.offsetY / innerHeight) * 2 + 1);
  signRay.setFromCamera(signNdc, camera);
  return signRay.intersectObject(street.sign.board, false).length > 0;
}
canvas.addEventListener('pointermove', (e) => {
  if (mode === 'street') {
    const over = onSign(e);
    if (over && !overSign) street.nudgeSign(0.8);
    overSign = over;
    canvas.style.cursor = over ? 'pointer' : '';
    return;
  }
  if (e.pointerType === 'touch') return;
  const c = mode === 'bay' || mode === 'showcase' ? productAt(candidates(), e.offsetX, e.offsetY, camera, innerWidth, innerHeight) : null;
  setHoverPick(c, e);
});
canvas.addEventListener('pointerleave', () => setHoverPick(null));
canvas.addEventListener('click', (e) => {
  if (mode === 'street') {
    if (onSign(e)) return enter();
    street.nudgeSign(1.4); // not there: the sign swings, so the eye finds it
    return;
  }
  if (mode !== 'bay' && mode !== 'showcase') return;
  const c = productAt(candidates(), e.offsetX, e.offsetY, camera, innerWidth, innerHeight);
  if (c) openProduct(c);
});

// ---------- camera ----------
// The camera never follows the pointer: HTML labels sit on top of the scene and must stay still.
const rig = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: HALL_FOV };
const frame = { wide: true, hall: { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: HALL_FOV }, cy: 2, street: null };
const view = { dir: 0 }; // directory labels visibility
let mode = 'loading';
let current = null; // bay we are at / flying to
let curShow = null; // showcase we are at / flying to

function setMode(m) {
  mode = m;
  body.dataset.mode = m;
  wake();
}

// the directory framed between the header and the bottom of the screen; on tall phones the camera would have to
// stand outside the shop to see all of it, so the lens widens instead
function fitHall(rect) {
  const w = innerWidth;
  const h = innerHeight;
  const topPx = (w <= 480 ? 64 : 72) + 10;
  const botPx = frame.wide ? 44 : 62; // phones: room for the showcase buttons at the bottom
  const t = 1 - (2 * topPx) / h;
  const b = -1 + (2 * botPx) / h;
  const maxZ = DIM.FRONT - 1.2;
  let fov = HALL_FOV;
  let d;
  let tan;
  for (;;) {
    tan = Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const dy = (rect.y1 - rect.y0) / ((t - b) * tan);
    const dx = (rect.x1 - rect.x0) / 2 / (0.94 * tan * camera.aspect);
    d = Math.max(dx, dy);
    if (DIM.zT + d <= maxZ || fov >= 70) break;
    fov += 2;
  }
  const cy = (rect.y1 + rect.y0) / 2 - ((t + b) / 2) * d * tan;
  const cx = (rect.x0 + rect.x1) / 2;
  frame.hall.pos.set(cx, cy, Math.min(DIM.zT + d, maxZ));
  frame.hall.look.set(cx, cy - 0.15, DIM.zT - 10);
  frame.hall.fov = fov;
  frame.cy = cy;
}

function bayPose(bay, out = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 }) {
  const D = 3.95;
  out.fov = frame.wide ? 58 : 62;
  const tan = Math.tan(THREE.MathUtils.degToRad(out.fov / 2));
  // wide screens: the shelf sits right of centre, its card on the left
  const off = frame.wide ? 0.3 * D * tan * camera.aspect : 0;
  const dz = bay.n * off;
  const y = frame.wide ? 2.0 : 2.05;
  out.pos.set(bay.faceX + bay.n * D, y, bay.zc + dz);
  out.look.set(bay.faceX, y - 0.02, bay.zc + dz);
  return out;
}

// waypoints in front of an aisle, beside its directory board (or over the tower on phones)
function mouth(bay) {
  const ax = bay.aisleX;
  const s = bay.n;
  if (frame.wide)
    return {
      pos: [new THREE.Vector3(ax + s * 1.45, 2.15, DIM.zT + 2.8), new THREE.Vector3(ax + s * 1.6, 2.0, DIM.zT - 0.9)],
      look: [new THREE.Vector3(ax + s * 0.6, 2.0, DIM.zT - 6), new THREE.Vector3(ax - s * 0.8, 1.95, bay.zc - 1.2)],
    };
  // rise above the tower first, glide over it, then drop into the aisle
  return {
    pos: [new THREE.Vector3(ax * 0.25, 6.95, DIM.zT + 6.5), new THREE.Vector3(ax * 0.7, 6.95, DIM.zT + 0.6), new THREE.Vector3(ax + s * 1.3, 3.1, DIM.zT - 1.8)],
    look: [new THREE.Vector3(ax * 0.5, 5, -6), new THREE.Vector3(ax, 3.6, -5), new THREE.Vector3(ax - s * 0.8, 2.1, bay.zc - 1)],
  };
}

function showPose(sc, out = { pos: new THREE.Vector3(), look: new THREE.Vector3(), fov: 50 }) {
  out.fov = frame.wide ? 48 : 62;
  const D = frame.wide ? 3.0 : 3.5;
  const tan = Math.tan(THREE.MathUtils.degToRad(out.fov / 2));
  // wide screens: the podium sits right of centre, its card on the left; phones: podium above, card below
  const off = frame.wide ? 0.28 * D * tan * camera.aspect : 0;
  out.pos.set(sc.x - off, frame.wide ? 1.55 : 1.85, SHOWCASE_Z + D);
  out.look.set(sc.x - off, frame.wide ? 0.95 : 0.55, SHOWCASE_Z);
  return out;
}

// the way out of wherever the camera stands now, back to the entrance
function wayOut() {
  if (mode === 'bay' && current) {
    const m = mouth(current);
    return { pos: [...m.pos].reverse(), look: [...m.look].reverse() };
  }
  if (mode === 'showcase' && curShow)
    return { pos: [new THREE.Vector3(curShow.x * 0.55, 2.2, DIM.zT + 3.6)], look: [new THREE.Vector3(curShow.x * 0.3, 1.6, DIM.zT - 4)] };
  return { pos: [], look: [] };
}

let flight = null;
function fly(posPts, lookPts, fovTo, { duration, onDone, ease = 'power2.inOut' } = {}) {
  flight?.kill();
  const pc = new THREE.CatmullRomCurve3(posPts, false, 'centripetal');
  const lc = new THREE.CatmullRomCurve3(lookPts, false, 'centripetal');
  const fov0 = rig.fov;
  const len = pc.getLength();
  const p = { t: 0 };
  flight = gsap.to(p, {
    t: 1,
    duration: duration ?? THREE.MathUtils.clamp(len / 7, 1.8, 3.4),
    ease,
    onUpdate: () => {
      pc.getPoint(p.t, rig.pos);
      lc.getPoint(p.t, rig.look);
      rig.fov = fov0 + (fovTo - fov0) * gsap.parseEase('power1.inOut')(p.t);
    },
    onComplete: () => {
      flight = null;
      onDone?.();
    },
  });
}

const stage = document.querySelector('.stage');
function layout() {
  const w = innerWidth;
  const h = innerHeight;
  stage.style.height = `${h}px`; // exactly one window, so screen and scene coordinates agree
  renderer.setSize(w, h, false);
  reflection.setSize(w * pixelRatio, h * pixelRatio);
  post?.setSize(w, h, pixelRatio);
  camera.aspect = w / h;
  frame.wide = camera.aspect >= 1.5;
  body.dataset.layout = frame.wide ? 'wide' : 'stack';
  const rect = directory.layout(frame.wide ? 'wide' : 'stack');
  renderer.shadowMap.needsUpdate = true; // the directory boards may have moved
  fitHall(rect);
  if (street) frame.street = street.streetPose(camera.aspect);

  if (mode === 'loading' || mode === 'street') streetPose();
  else if (mode === 'hall') hallPose();
  else if (mode === 'bay' && current) Object.assign(rig, bayPose(current));
  else if (mode === 'showcase' && curShow) Object.assign(rig, showPose(curShow));
  wake();
}

const streetPose = () => {
  if (!frame.street) return;
  rig.pos.copy(frame.street.pos);
  rig.look.copy(frame.street.look);
  rig.fov = frame.street.fov;
};
const hallPose = () => {
  rig.pos.copy(frame.hall.pos);
  rig.look.copy(frame.hall.look);
  rig.fov = frame.hall.fov;
};

// ---------- street → hall ----------
function showTiles() {
  view.dir = 0;
  gsap.to(view, { dir: 1, duration: 0.8, delay: 0.1 });
}

function arrive() {
  try {
    sessionStorage.setItem(INSIDE_KEY, '1');
  } catch {
    /* private window: the street shows again next time */
  }
  shoppers?.dispose();
  shoppers = null;
  street?.dispose();
  street = null;
  renderer.toneMappingExposure = EXPOSURE;
  body.classList.add('is-entered');
  setMode('hall');
  wake(1200);
}

let entering = null; // the promise of the walk-in, so a category picked from the street can wait for it
function enter() {
  if (entering) return entering;
  if (mode !== 'street') return Promise.resolve();
  setMode('enter');
  body.classList.add('is-entering');
  const flash = document.querySelector('.door-flash');
  entering = new Promise((resolve) => {
    if (reducedMotion()) {
      hallPose();
      arrive();
      showTiles();
      return resolve();
    }
    const doorstep = street.doorstep();
    const through = street.threshold();
    const tl = gsap.timeline({
      onComplete: () => {
        arrive();
        resolve();
      },
    });
    const ex = { v: EXPOSURE };
    tl.to(street.doors, { open: 1, duration: 1.2, ease: 'power3.inOut' }, 0)
      // walk up to the door…
      .to(rig.pos, { x: doorstep.x, y: doorstep.y, z: doorstep.z, duration: 1.7, ease: 'power2.inOut' }, 0.15)
      .to(rig.look, { x: 0, y: 1.6, z: DIM.FRONT - 8, duration: 1.5, ease: 'power2.inOut' }, 0.15)
      .to(rig, { fov: 56, duration: 1.7, ease: 'power2.inOut' }, 0.15)
      // …through it: for a moment the eyes adjust to the bright shop
      .to(rig.pos, { x: through.x, y: through.y, z: through.z, duration: 0.9, ease: 'power1.in' }, 1.85)
      .to(ex, { v: EXPOSURE * 1.75, duration: 0.55, ease: 'power2.in', onUpdate: () => (renderer.toneMappingExposure = ex.v) }, 2.05)
      .to(flash, { opacity: 0.55, duration: 0.3, ease: 'power2.in' }, 2.3)
      .add(() => {
        // out of sight now: the street and the shoppers are not needed any more
        if (shoppers) shoppers.group.visible = false;
        if (street) street.group.visible = false;
      }, 2.6)
      .to(flash, { opacity: 0, duration: 0.7, ease: 'power2.out' }, 2.62)
      .to(ex, { v: EXPOSURE, duration: 0.9, ease: 'power2.out', onUpdate: () => (renderer.toneMappingExposure = ex.v) }, 2.6)
      // …and on to the directory
      .add(() => {
        const target = frame.hall;
        gsap.to(rig.pos, { x: target.pos.x, y: target.pos.y, z: target.pos.z, duration: 2.0, ease: 'power3.out' });
        gsap.to(rig.look, { x: target.look.x, y: target.look.y, z: target.look.z, duration: 1.8, ease: 'power3.out' });
        gsap.to(rig, { fov: target.fov, duration: 2.0, ease: 'power2.out' });
        gsap.delayedCall(1.1, showTiles);
      }, 2.75)
      .to({}, { duration: 2.0 }, 2.75);
    // first the sign on the door spins round on its chain, then all of the above
    tl.shiftChildren(0.75);
    tl.to(street.sign, { spin: 1, duration: 0.95, ease: 'power2.inOut' }, 0);
  });
  return entering;
}
document.querySelector('.enter-btn').addEventListener('click', () => enter());

// ---------- hall ↔ shelf ----------
function go(catId, onArrive) {
  const bay = hall.bay(catId);
  if (!bay) return;
  if (mode === 'street' || mode === 'enter') return enter().then(() => go(catId, onArrive));
  if (mode === 'product') {
    // put the product back first
    afterQv = () => go(catId, onArrive);
    return qv.close();
  }
  if (mode === 'bay' && current === bay) return onArrive?.();
  if (mode !== 'hall' && mode !== 'bay' && mode !== 'showcase') return;
  // back out of where we are, then into the aisle
  const out = wayOut();
  bayView.hide();
  hideShowcase();
  flyTo(bay, [rig.pos.clone(), ...out.pos], [rig.look.clone(), ...out.look], onArrive);
}

function flyTo(bay, pos, look, onArrive) {
  setMode('fly');
  curShow = null;
  directory.tiles.forEach((t) => t.btn.blur());
  hoverTile = null;
  hall.setHover(null);
  current = bay;
  hall.setFocusBay(bay);
  const m = mouth(bay);
  const end = bayPose(bay);
  gsap.to(view, { dir: 0, duration: 0.35 });
  gsap.to(hall.lights, { focus: 1, duration: 1.4, delay: 0.8, onUpdate: () => (hall.lights.dirty = true) });
  if (post) {
    post.uniforms.uFocus.value.set(frame.wide ? 0.65 : 0.5, 0.5, frame.wide ? 0.27 : 0.75, frame.wide ? 0.62 : 0.6);
    gsap.to(post.uniforms.uDof, { value: 1, duration: 1, delay: 1.2 });
  }
  fly([...pos, ...m.pos, end.pos], [...look, ...m.look, end.look], end.fov, {
    onDone: () => {
      setMode('bay');
      bayView.show(bay);
      if (onArrive) setTimeout(onArrive, 650);
    },
  });
}

// ---------- showcases ----------
const showUi = document.querySelector('.show-ui');
const showEl = {
  eyebrow: showUi.querySelector('.show-eyebrow'),
  title: showUi.querySelector('.show-title'),
  sub: showUi.querySelector('.show-sub'),
  timer: showUi.querySelector('.show-timer'),
  timerVal: showUi.querySelector('.show-timer strong'),
  list: showUi.querySelector('.show-list'),
};
function showShowcase(sc) {
  showEl.eyebrow.textContent = sc.id === 'yalda' ? 'ویترین ویژه‌ی یلدا' : 'ویترین ورودی';
  showEl.title.textContent = sc.title;
  showEl.sub.textContent = sc.sub;
  showEl.timer.hidden = !sc.timer;
  showEl.list.innerHTML = sc.picks
    .map(({ product: p }, i) => `<li><button type="button" class="show-item" data-i="${i}">
      <span class="si-thumb">${productSVG(p.shape, p.hue, `sc-${sc.id}-${i}`)}</span>
      <span class="si-info"><strong>${p.name}</strong><span class="si-price">${p.oldPrice ? `<del>${fa(p.oldPrice)}</del>` : ''}<b>${fa(p.price)}</b> تومان</span></span>
      ${p.discount ? `<span class="si-off">٪${fa(p.discount)}</span>` : ''}</button></li>`)
    .join('');
  showUi.hidden = false;
  showUi.dataset.show = sc.id;
  gsap.fromTo(showUi.querySelector('.show-card'), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' });
  setTimeout(() => showUi.querySelector('.show-back').focus({ preventScroll: true }), 400);
}
function hideShowcase() {
  if (showUi.hidden) return;
  gsap.to(showUi.querySelector('.show-card'), { opacity: 0, duration: 0.3, onComplete: () => (showUi.hidden = true) });
}
showUi.addEventListener('click', (e) => {
  const item = e.target.closest('.show-item');
  if (item && curShow) return openProduct(curShow.picks[+item.dataset.i]);
  if (e.target.closest('.show-back')) leaveShowcase();
});

function goShowcase(id) {
  const sc = showcases.byId(id);
  if (!sc) return;
  if (mode === 'street' || mode === 'enter') return enter().then(() => goShowcase(id));
  if (mode === 'product') {
    afterQv = () => goShowcase(id);
    return qv.close();
  }
  if (mode === 'showcase' && curShow === sc) return;
  if (mode !== 'hall' && mode !== 'bay' && mode !== 'showcase') return;
  const out = wayOut();
  bayView.hide();
  hideShowcase();
  if (mode === 'bay') gsap.to(hall.lights, { focus: 0, duration: 1, onUpdate: () => (hall.lights.dirty = true), onComplete: () => hall.setFocusBay(null) });
  setMode('fly');
  current = null;
  hall.stock.focus(null);
  curShow = sc;
  directory.tiles.forEach((t) => t.btn.blur());
  gsap.to(view, { dir: 0, duration: 0.35 });
  const end = showPose(sc);
  const near = new THREE.Vector3(sc.x * 0.8, frame.wide ? 1.9 : 2.4, SHOWCASE_Z + (frame.wide ? 3.6 : 4.4));
  if (post) {
    post.uniforms.uFocus.value.set(frame.wide ? 0.64 : 0.5, frame.wide ? 0.52 : 0.68, frame.wide ? 0.26 : 0.55, frame.wide ? 0.5 : 0.36);
    gsap.to(post.uniforms.uDof, { value: 0.8, duration: 1, delay: 1 });
  }
  fly([rig.pos.clone(), ...out.pos, near, end.pos], [rig.look.clone(), ...out.look, new THREE.Vector3(sc.x, 1.1, SHOWCASE_Z), end.look], end.fov, {
    onDone: () => {
      setMode('showcase');
      showShowcase(sc);
    },
  });
}

function leaveShowcase() {
  if (mode !== 'showcase') return;
  const sc = curShow;
  setMode('fly');
  hideShowcase();
  if (post) gsap.to(post.uniforms.uDof, { value: 0, duration: 0.6 });
  fly([rig.pos.clone(), new THREE.Vector3(sc.x * 0.55, 2.2, DIM.zT + 3.6), frame.hall.pos.clone()], [rig.look.clone(), new THREE.Vector3(sc.x * 0.3, 1.6, DIM.zT - 4), frame.hall.look.clone()], frame.hall.fov, {
    onDone: () => {
      curShow = null;
      setMode('hall');
      sc.btn.focus({ preventScroll: true });
    },
  });
  gsap.to(view, { dir: 1, duration: 0.6, delay: 1.0 });
}
document.querySelector('.show-layer').addEventListener('click', (e) => {
  const b = e.target.closest('[data-show]');
  if (b) goShowcase(b.dataset.show);
});

// ---------- search: "take me to the shelf" ----------
const search = createSearch({
  data,
  button: document.querySelector('.search-btn'),
  panel: document.querySelector('.search-panel'),
  onGo: (catId, subId) => {
    if (scrollY > 0) scrollTo({ top: 0, behavior: 'smooth' });
    const bay = hall.bay(catId);
    const ri = subId ? bay.rows.findIndex((r) => r.sub === subId) : -1;
    go(catId, () => bayView.highlight(ri));
  },
});

function leaveBay() {
  if (mode !== 'bay') return;
  const bay = current;
  setMode('fly');
  bayView.hide();
  hall.stock.focus(null);
  const m = mouth(bay);
  if (post) gsap.to(post.uniforms.uDof, { value: 0, duration: 0.6 });
  gsap.to(hall.lights, {
    focus: 0,
    duration: 1,
    onUpdate: () => (hall.lights.dirty = true),
    onComplete: () => hall.setFocusBay(null),
  });
  fly([rig.pos.clone(), ...[...m.pos].reverse(), frame.hall.pos.clone()], [rig.look.clone(), ...[...m.look].reverse(), frame.hall.look.clone()], frame.hall.fov, {
    onDone: () => {
      current = null;
      setMode('hall');
      const tile = directory.tileOf(bay.id);
      tile?.btn.focus({ preventScroll: true });
    },
  });
  gsap.to(view, { dir: 1, duration: 0.6, delay: 1.2 });
}

function choose(bay, subId, ri, x, y) {
  if (mode !== 'bay') return;
  setMode('leaving');
  const row = bay.rows[ri];
  // lean in towards the chosen shelf, then the curtain closes
  const target = new THREE.Vector3(bay.faceX + bay.n * 1.4, row.y + 0.15, rig.look.z);
  gsap.to(rig.pos, { x: target.x, y: target.y, z: target.z, duration: 1.1, ease: 'power2.in' });
  gsap.to(rig.look, { y: row.y + 0.1, duration: 1.1, ease: 'power2.in' });
  setTimeout(() => wipeTo(`products.html?cat=${bay.id}${subId ? `&sub=${subId}` : ''}`, x, y), 350);
}

// ---------- header: category menu ----------
const menuBtn = document.querySelector('.cat-menu-btn');
const menu = document.querySelector('.cat-menu');
menu.innerHTML = data.groups
  .map(
    (g) => `<section><h3>${g.name}<span>${g.en}</span></h3><ul>${g.categories
      .map((c) => `<li><button type="button" data-cat="${c.id}">${c.name}</button></li>`)
      .join('')}</ul></section>`,
  )
  .join('');
function setMenu(openIt) {
  menu.hidden = !openIt;
  menuBtn.setAttribute('aria-expanded', String(openIt));
  if (openIt) menu.querySelector('button')?.focus({ preventScroll: true });
}
menuBtn.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  setMenu(false);
  go(b.dataset.cat);
});
menu.addEventListener('pointerover', (e) => {
  const b = e.target.closest('[data-cat]');
  if (mode === 'hall') hall.setHover(b ? hall.bay(b.dataset.cat) : null);
  hoverTile = b ? directory.tileOf(b.dataset.cat) : null;
  wake();
});
menu.addEventListener('pointerleave', () => {
  hoverTile = null;
  hall.setHover(null);
  wake();
});
addEventListener('click', (e) => {
  if (!menu.hidden && !e.target.closest('.cat-menu, .cat-menu-btn')) setMenu(false);
});

// from the street the page below is not there yet: walk in first, then scroll down
const scrollToSection = (el) => {
  const down = () => el.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' });
  if (mode === 'street' || mode === 'enter') enter().then(() => setTimeout(down, 300));
  else down();
};
document.querySelector('.scroll-cue')?.addEventListener('click', () => scrollToSection(document.querySelector('.site-main')));
document.querySelectorAll('.site-nav a[href^="#"]:not([href="#"])').forEach((a) =>
  a.addEventListener('click', (e) => {
    const el = document.querySelector(a.getAttribute('href'));
    if (!el) return;
    e.preventDefault();
    scrollToSection(el);
  }),
);
const onScroll = () => {
  body.classList.toggle('is-scrolled', scrollY > 40);
  wake();
};
addEventListener('scroll', onScroll, { passive: true });

// ---------- input ----------
addEventListener('pointermove', () => wake(), { passive: true });
addEventListener('pointerdown', () => wake(), { passive: true });
addEventListener('keydown', (e) => {
  wake();
  if (e.key !== 'Escape') return;
  if (search.open) return search.setOpen(false);
  if (!menu.hidden) return setMenu(false);
  if (mode === 'product') return qv.close();
  if (mode === 'bay') leaveBay();
  if (mode === 'showcase') leaveShowcase();
});
addEventListener('keydown', (e) => {
  // "/" opens the search, as on most stores
  if (e.key === '/' && !search.open && !/input|textarea/i.test(document.activeElement?.tagName ?? '') && mode !== 'loading') {
    e.preventDefault();
    search.setOpen(true);
  }
});
document.querySelector('.brand-home').addEventListener('click', (e) => {
  e.preventDefault();
  if (scrollY > 0) scrollTo({ top: 0, behavior: reducedMotion() ? 'auto' : 'smooth' });
  if (mode === 'product') {
    afterQv = () => (qvReturn === 'bay' ? leaveBay() : leaveShowcase());
    return qv.close();
  }
  if (mode === 'bay') leaveBay();
  if (mode === 'showcase') leaveShowcase();
});

let resizeQueued = false;
addEventListener('resize', () => {
  if (resizeQueued) return;
  resizeQueued = true;
  requestAnimationFrame(() => {
    resizeQueued = false;
    layout();
  });
});

// ---------- drawing only when needed ----------
// awake: something just happened (input, a hover, a tween) → every frame is drawn.
// ambient: in the store with nothing happening, the little turning icons and candles still move, at 30 fps,
//   for a while after the last input; then they settle and only the offer countdown (once a second) is drawn.
// street: always drawn (neon, shoppers walking).
let wakeUntil = 0;
let ambientUntil = 0;
const AMBIENT_MS = 14000;
function wake(ms = 400) {
  const now = performance.now();
  wakeUntil = Math.max(wakeUntil, now + ms);
  ambientUntil = now + AMBIENT_MS;
}
const tweening = () => gsap.globalTimeline.getChildren(true, true, false).some((t) => t.isActive());

const clock = new THREE.Clock();
const perf = { frames: 0, time: 0, checked: false };
const lastCam = new THREE.Matrix4();
let lastDraw = 0;
let lastSecond = -1;
let ambientT = 0;

function tick(now) {
  const dt = Math.min(clock.getDelta(), 0.05);
  const onStage = scrollY < innerHeight - 2; // nothing to draw while the footer covers the stage
  const live = mode === 'street' || mode === 'enter' || mode === 'product';
  const busy = live || now < wakeUntil || tweening() || hall.lights.dirty;
  const ambient = !busy && now < ambientUntil && (mode === 'hall' || mode === 'bay' || mode === 'showcase');
  const second = Math.floor(Date.now() / 1000);
  const timerDue = second !== lastSecond && (mode === 'hall' || mode === 'showcase');
  if (!onStage || !(busy || (ambient && now - lastDraw > 32) || timerDue)) return;
  lastSecond = second;
  const step = now - lastDraw > 200 ? 0.016 : Math.min((now - lastDraw) / 1000, 0.05);
  lastDraw = now;
  // ambient motion (icons, candles) only advances while it is allowed to run
  if (busy || ambient) ambientT += step;

  camera.position.copy(rig.pos);
  camera.lookAt(rig.look);
  if (camera.fov !== rig.fov) {
    camera.fov = rig.fov;
    camera.updateProjectionMatrix();
  }
  camera.updateMatrixWorld();
  const moved = !camera.matrixWorld.equals(lastCam);
  lastCam.copy(camera.matrixWorld);
  if (moved) hall.stock.updateLOD(camera.position);

  street?.update(ambientT);
  shoppers?.update(dt);
  hall.update();
  directory.update(busy || ambient ? step : 0, ambientT, camera, innerWidth, innerHeight, hoverTile, view.dir);
  bayView.update(camera, innerWidth, innerHeight);
  showcases.update(ambientT, camera, innerWidth, innerHeight, mode === 'hall' ? view.dir : 0, frame.wide);
  if (curShow?.timer && !showUi.hidden) showEl.timerVal.textContent = curShow.meta.textContent;
  qv.update(dt);

  reflection.update(camera);
  if (post) post.render(scene, camera, ambientT, !postOn);
  else renderer.render(scene, camera);

  // a slow machine gives up the post effects first, then some resolution
  if ((mode === 'hall' || mode === 'street') && busy && !perf.checked && scrollY < 10) {
    perf.frames++;
    perf.time += dt;
    if (perf.frames > 120) {
      perf.checked = true;
      if (perf.time / perf.frames > 1 / 40 && postOn) {
        postOn = false;
        perf.checked = false;
        perf.frames = perf.time = 0;
      } else if (perf.time / perf.frames > 1 / 40 && pixelRatio > 1) {
        pixelRatio = Math.max(1, pixelRatio * 0.7);
        renderer.setPixelRatio(pixelRatio);
        layout();
      }
    }
  }
}

// for checking the scene from the console (performance numbers, state)
window.__store = { tier, renderer, scene, camera, hall, directory, rig, frame, go, enter, get mode() { return mode; }, get postOn() { return postOn; } };

// ---------- start ----------
async function start() {
  // always arrive at the store, not halfway down the footer
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  scrollTo(0, 0);
  if (location.hash === '#store') history.replaceState(null, '', location.pathname + location.search);
  layout();
  try {
    // compile every shader up front, so nothing stalls on the first frames
    hall.update();
    directory.update(0, 0, camera, innerWidth, innerHeight, null, 0);
    if (!startInside) {
      street.update(0);
      shoppers.update(0.016);
    }
    camera.position.copy(rig.pos);
    camera.lookAt(rig.look);
    camera.updateMatrixWorld();
    hall.stock.updateLOD(camera.position);
    shareShaders(scene);
    // compile for the render targets the scene is really drawn into: a shader for the screen is another program
    // (tone mapping is built in), and compiling the wrong one only means compiling everything twice
    performance.mark('ab:built');
    const targets = post ? [post.target] : [null, reflection.target];
    const prev = renderer.getRenderTarget();
    // the post-effect shaders start compiling now too, side by side with the scene's
    const postWaits = post ? post.prepare() : [];
    if (parallelCompile) {
      // the browser compiles in the background: wait for all of it, a fraction of a second
      const waits = targets.map((t) => (renderer.setRenderTarget(t), renderer.compileAsync(scene, camera))).concat(postWaits);
      renderer.setRenderTarget(prev);
      await atMost(Promise.all(waits), 4000);
    } else {
      // Firefox: started all at once, the GPU process compiles them side by side (see warmup.js)
      await atMost(warmUp({ renderer, scene, camera, targets }), 8000);
    }
    performance.mark('ab:compiled');
    // one frame behind the loader: the shadow and post-effect shaders compile here, not on the first visible frame
    if (post) post.render(scene, camera, 0, !postOn);
    else renderer.render(scene, camera);
  } catch {
    /* shaders compile on first draw instead */
  }
  wake(1500);
  renderer.setAnimationLoop(tick);
  body.classList.add('is-ready');
  performance.mark('ab:ready');

  if (startInside) {
    hallPose();
    body.classList.add('is-entering', 'is-entered');
    setMode('hall');
    showTiles();
    wipeReveal(0.15);
    return;
  }
  setMode('street');
  streetPose();
  wipeReveal(0.15);
  // the visitor knocked on the poster's door while the store was getting ready (see the end of index.html)
  if (window.__abEnter) {
    document.documentElement.classList.remove('is-waiting');
    setTimeout(() => enter(), 400);
  }
}

start();
