// Quick view: any product on a shelf or a showcase can be picked up. It lifts off, comes to the front and turns
// (drag to turn it yourself); a card shows its details. "Add to cart" sends it flying into the cart in the header,
// and a fresh one pops back onto the shelf. Closing puts it back where it stood.
import * as THREE from 'three';
import { SHAPES } from './stock.js';
import { fa, findCategory } from '../shared/utils.js';

const gsap = window.gsap;

/** Finds the product under a screen point among candidates [{stock, h, normal}], or null. */
export function productAt(cands, x, y, cam, w, h) {
  const v = new THREE.Vector3();
  const ppm = h / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2))); // pixels per metre at 1 m
  let best = null;
  let bestD = Infinity;
  for (const c of cands) {
    const m = c.stock.baseMatrix(c.h);
    v.setFromMatrixPosition(m);
    const s = m.elements[5] || 1;
    const half = (SHAPES[c.h.shape].w * s) / 2;
    const dist = v.distanceTo(cam.position);
    v.project(cam);
    if (v.z > 1) continue;
    const px = (v.x * 0.5 + 0.5) * w;
    const py = (-v.y * 0.5 + 0.5) * h;
    const k = ppm / dist;
    const dx = Math.abs(x - px);
    const dy = py - y; // how far above the product's foot
    const tall = SHAPES[c.h.shape].h * s * k;
    if (dx < half * k * 1.05 + 2 && dy > -4 && dy < tall + 4) {
      const d = dx + Math.abs(dy - 0.5 * tall) * 0.5;
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
  }
  return best;
}

export function createQuickView({ scene, camera, ui, post, cartEl, onAdd, onClosed }) {
  const el = {
    brand: ui.querySelector('.qv-brand'),
    name: ui.querySelector('.qv-name'),
    variant: ui.querySelector('.qv-variant'),
    where: ui.querySelector('.qv-where'),
    rating: ui.querySelector('.qv-rating'),
    old: ui.querySelector('.qv-old'),
    price: ui.querySelector('.qv-price-now'),
    off: ui.querySelector('.qv-off'),
    stock: ui.querySelector('.qv-stock'),
    add: ui.querySelector('.qv-add'),
    more: ui.querySelector('.qv-more'),
    close: ui.querySelector('.qv-close'),
  };
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.MeshBasicMaterial({ color: '#f7eef0', transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }),
  );
  backdrop.visible = false;
  backdrop.renderOrder = 5;
  scene.add(backdrop);

  let cur = null; // { pick, group, from: {p, q, s}, t, spin, vel }
  let wide = true;
  const fwd = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const yawQ = new THREE.Quaternion();
  const spinQ = new THREE.Quaternion();
  const UP = new THREE.Vector3(0, 1, 0);
  const savedDof = { value: 0, focus: new THREE.Vector4() };

  // where the product hangs on screen (NDC), and how big
  const screenAt = () => (wide ? [0.3, -0.04, 0.46] : [0, 0.3, 0.3]);

  // held at a fixed distance and scaled to fill `frac` of the screen height,
  // so tiny jars and tall tubes come out the same size (sets cur.toS)
  const HOLD = 0.7;
  function placeAnchor(group, out) {
    const [nx, ny, frac] = screenAt();
    const H = frac * 2 * HOLD * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    cur.toS = H / group.userData.height;
    tmp.set(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize();
    out.copy(camera.position).addScaledVector(tmp, HOLD);
    out.y -= H / 2;
    return HOLD;
  }

  function fill(p) {
    const found = findCategory(p.category);
    const sub = found?.category.subs.find((s) => s.id === p.sub);
    el.brand.textContent = p.brand.name;
    el.name.textContent = p.name;
    el.variant.textContent = p.variant;
    el.where.textContent = cur.pick.where || (found ? `${found.category.name} · ${sub?.name ?? ''}` : '');
    el.rating.innerHTML = `<svg class="icon"><use href="#i-star"/></svg>${fa(p.rating)} <small>(${fa(p.reviews)} نظر)</small>`;
    el.old.textContent = p.oldPrice ? fa(p.oldPrice) : '';
    el.off.textContent = p.discount ? `٪${fa(p.discount)}` : '';
    el.off.hidden = !p.discount;
    el.price.innerHTML = `${fa(p.price)} <small>تومان</small>`;
    el.stock.textContent = p.inStock ? 'موجود در انبار، ارسال از امروز' : 'فعلاً ناموجود';
    el.stock.classList.toggle('is-out', !p.inStock);
    el.add.disabled = !p.inStock;
    el.add.textContent = p.inStock ? 'افزودن به سبد خرید' : 'ناموجود';
    el.more.href = `products.html?cat=${p.category}&sub=${p.sub}`;
    el.more.innerHTML = `همه‌ی «${sub?.name ?? found?.category.name}» <span aria-hidden="true">←</span>`;
  }

  function open(pick, isWide) {
    if (cur) return;
    wide = isWide;
    const group = pick.stock.single(pick.h);
    const base = pick.stock.baseMatrix(pick.h);
    const from = { p: new THREE.Vector3(), q: new THREE.Quaternion(), s: 1 };
    const sv = new THREE.Vector3();
    base.decompose(from.p, from.q, sv);
    from.s = sv.x;
    group.position.copy(from.p);
    group.quaternion.copy(from.q);
    group.scale.setScalar(from.s);
    scene.add(group);
    pick.stock.setHidden(pick.h, true);
    cur = { pick, group, from, t: { v: 0 }, spin: 0, vel: 0.5, busy: true, drag: null };
    fill(pick.product);
    ui.hidden = false;
    document.body.classList.add('is-qv');
    backdrop.visible = true;
    if (post) {
      savedDof.value = post.uniforms.uDof.value;
      savedDof.focus.copy(post.uniforms.uFocus.value);
      const [nx, ny] = screenAt();
      post.uniforms.uFocus.value.set(0.5 + nx / 2, 0.5 + ny / 2, wide ? 0.13 : 0.3, wide ? 0.3 : 0.2);
      gsap.to(post.uniforms.uDof, { value: 1, duration: 0.6 });
    }
    gsap.to(backdrop.material, { opacity: 0.55, duration: 0.6 });
    gsap.to(cur.t, { v: 1, duration: 0.9, ease: 'power3.inOut', onComplete: () => cur && (cur.busy = false) });
    gsap.fromTo(ui, { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.6, delay: 0.25, ease: 'expo.out' });
    setTimeout(() => el.add.focus({ preventScroll: true }), 500);
  }

  function finish(restock) {
    const { pick, group } = cur;
    scene.remove(group);
    group.userData.dispose();
    cur = null;
    ui.hidden = true;
    document.body.classList.remove('is-qv');
    backdrop.visible = false;
    if (restock) {
      // a fresh one pops onto the shelf
      pick.stock.setHidden(pick.h, false);
      const base = pick.stock.baseMatrix(pick.h);
      const s = { v: 0.001 };
      const m = new THREE.Matrix4();
      gsap.to(s, { v: 1, duration: 0.7, delay: 0.2, ease: 'back.out(2.5)', onUpdate: () => pick.stock.setMatrix(pick.h, m.copy(base).multiply(new THREE.Matrix4().makeScale(s.v, s.v, s.v))) });
      pick.stock.setMatrix(pick.h, m.copy(base).multiply(new THREE.Matrix4().makeScale(0.001, 0.001, 0.001)));
    } else pick.stock.setHidden(pick.h, false);
    onClosed?.();
  }

  function releaseLook() {
    gsap.to(backdrop.material, { opacity: 0, duration: 0.5 });
    gsap.to(ui, { opacity: 0, duration: 0.25 });
    if (post) {
      post.uniforms.uFocus.value.copy(savedDof.focus);
      gsap.to(post.uniforms.uDof, { value: savedDof.value, duration: 0.5 });
    }
  }

  function close() {
    if (!cur || cur.closing) return;
    cur.closing = true;
    cur.busy = true;
    releaseLook();
    gsap.to(cur.t, { v: 0, duration: 0.7, ease: 'power3.inOut', onComplete: () => finish(false) });
  }

  function add() {
    if (!cur || cur.closing || !cur.pick.product.inStock) return;
    cur.closing = true;
    cur.busy = true;
    const { group } = cur;
    // fly into the cart icon in the header
    const r = cartEl.getBoundingClientRect();
    const nx = ((r.left + r.width / 2) / innerWidth) * 2 - 1;
    const ny = -((r.top + r.height / 2) / innerHeight) * 2 + 1;
    const end = new THREE.Vector3(nx, ny, 0.5).unproject(camera).sub(camera.position).normalize().multiplyScalar(0.45).add(camera.position);
    cur.flying = true;
    releaseLook();
    gsap.to(group.position, { x: end.x, y: end.y, z: end.z, duration: 0.75, ease: 'power2.in' });
    gsap.to(group.scale, { x: 0.05, y: 0.05, z: 0.05, duration: 0.75, ease: 'power2.in' });
    gsap.to(cur, { vel: 9, duration: 0.75 });
    setTimeout(() => {
      onAdd?.(cur.pick.product);
      finish(true);
    }, 760);
  }

  el.add.addEventListener('click', add);
  el.close.addEventListener('click', close);

  // drag to turn
  addEventListener('pointerdown', (e) => {
    if (!cur || cur.busy || e.target.closest('.qv, .site-header')) return;
    cur.drag = { x: e.clientX, spin: cur.spin, moved: false };
  });
  addEventListener('pointermove', (e) => {
    if (!cur?.drag) return;
    const dx = e.clientX - cur.drag.x;
    if (Math.abs(dx) > 4) cur.drag.moved = true;
    cur.spin = cur.drag.spin + dx * 0.012;
  });
  addEventListener('pointerup', () => {
    if (!cur?.drag) return;
    const moved = cur.drag.moved;
    cur.drag = null;
    if (!moved) close(); // a tap outside the product puts it back
  });

  return {
    get open() {
      return !!cur;
    },
    show: open,
    close,
    update(dt) {
      if (!cur) return;
      const { group, from, t } = cur;
      // backdrop: a pale veil between the product and the store
      camera.getWorldDirection(fwd);
      const d = cur.flying ? 0.9 : placeAnchor(group, anchor) + 0.3;
      backdrop.position.copy(camera.position).addScaledVector(fwd, d);
      backdrop.quaternion.copy(camera.quaternion);
      const bh = 2 * d * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.1;
      backdrop.scale.set(bh * camera.aspect, bh, 1);
      if (cur.flying) {
        cur.spin += dt * cur.vel;
        group.quaternion.multiply(spinQ.setFromAxisAngle(UP, dt * cur.vel));
        return;
      }
      if (!cur.drag) cur.spin += dt * cur.vel * (cur.busy ? 0 : 1);
      placeAnchor(group, anchor);
      const k = t.v;
      group.position.lerpVectors(from.p, anchor, k);
      group.position.y += Math.sin(k * Math.PI) * 0.12;
      // turned to face the camera (upright), then spinning
      const yaw = Math.atan2(camera.position.x - anchor.x, camera.position.z - anchor.z);
      yawQ.setFromAxisAngle(UP, yaw + cur.spin * k);
      group.quaternion.slerpQuaternions(from.q, yawQ, k);
      group.scale.setScalar(THREE.MathUtils.lerp(from.s, cur.toS, k));
    },
  };
}
