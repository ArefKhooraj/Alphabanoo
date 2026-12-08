// Two showcase podiums at the entrance, in the gaps between the directory boards, in front of the inner end caps:
//   right (makeup side) → "amazing offer": five deals, and a live countdown to midnight on the poster behind it
//   left                → Yalda night: a red velvet podium with pomegranates, candles, a watermelon slice and a
//                         Divan of Hafez (out of season it becomes "best sellers")
// Their products are real stock (labels, colours) so the quick view can lift them off just like shelf products.
import * as THREE from 'three';
import { createStock, stockShape, SHAPES } from './stock.js';
import { displayTexture, glowTexture } from './textures.js';
import { productsFor } from '../shared/products.js';
import { faDigits, hashStr } from '../shared/utils.js';
import { pomegranate, candle, flicker, watermelonSlice, hafezBook, giftBox } from './yalda.js';

export const SHOWCASE_Z = 0.95;
const SC = 1.5; // hero products stand larger than shelf stock

function deal(catId, subId, minOff) {
  const list = productsFor(catId, subId).filter((p) => p.inStock);
  const p = [...list].sort((a, b) => b.discount - a.discount || b.popularity - a.popularity)[0];
  const off = Math.max(p.discount, minOff + (hashStr(p.id) % 3) * 5);
  const old = p.oldPrice || p.price;
  return { ...p, oldPrice: old, discount: off, price: Math.round((old * (100 - off)) / 100 / 1000) * 1000 };
}

function bestSeller(catId) {
  return [...productsFor(catId).filter((p) => p.inStock)].sort((a, b) => b.popularity - a.popularity)[0];
}

const OFFERS = [['face', 'foundation'], ['lips', 'lipstick'], ['skin', 'serum'], ['perfume', 'women-perfume'], ['hair', 'hair-oil']];
const YALDA = [['perfume', 'women-perfume'], ['lips', 'lipstick'], ['nails', 'nail-polish'], ['body', 'body-lotion']];
const YALDA_COLORS = ['#a3122c', '#c8102e', '#7a0c22', '#e0243a'];

function untilMidnight() {
  const now = new Date();
  const end = new Date(now);
  end.setHours(24, 0, 0, 0);
  const s = Math.max(0, Math.floor((end - now) / 1000));
  const two = (n) => faDigits(String(n).padStart(2, '0'));
  return `${two(Math.floor(s / 3600))}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`;
}

export function createShowcases({ root, layer, season }) {
  const gold = new THREE.MeshStandardMaterial({ color: '#e6c27a', roughness: 0.25, metalness: 1 });
  const glow = glowTexture();
  const stock = createStock({ detail: 'hero' });
  const list = [];
  const candles = [];

  function podium(x, style) {
    const g = new THREE.Group();
    g.position.set(x, 0, SHOWCASE_Z);
    const skin = style === 'velvet' ? new THREE.MeshStandardMaterial({ color: '#7d1230', roughness: 0.85 }) : new THREE.MeshStandardMaterial({ color: '#f7e1e8', roughness: 0.28 });
    const cyl = (r, h, y, mat, seg = 48) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
      m.position.y = y + h / 2;
      g.add(m);
      return m;
    };
    cyl(0.62, 0.05, 0, gold);
    cyl(0.55, 0.7, 0.05, skin);
    cyl(0.575, 0.03, 0.75, gold);
    cyl(0.28, 0.2, 0.78, skin);
    cyl(0.295, 0.02, 0.98, gold);
    // a warm light behind the products
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: style === 'velvet' ? '#ffb070' : '#ffd6ea', blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, opacity: 0.35 }));
    halo.scale.set(1.5, 1.1, 1);
    halo.position.set(0, 1.15, -0.35);
    g.add(halo);
    root.add(g);
    return g;
  }

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  function place(sc, product, lx, y, lz, colors) {
    const shape = stockShape(product.shape, product.sub);
    const h = hashStr(product.id);
    const body = colors ? colors[h % colors.length] : `hsl(${product.hue} 62% 72%)`;
    const cap = ['#e6c27a', '#f3c2a6', '#fff6fa', '#1b1020'][h % 4];
    // face the entrance, turned a touch towards the podium's centre
    q.setFromAxisAngle(up, -Math.atan2(lx, 2.2));
    m4.compose(new THREE.Vector3(sc.x + lx, y, SHOWCASE_Z + lz), q, new THREE.Vector3(SC, SC, SC));
    const handle = stock.add(shape, m4, body, cap, h % 64);
    sc.picks.push({ stock, h: handle, product, normal: new THREE.Vector3(0, 0, 1), where: sc.title });
    return SHAPES[shape];
  }

  function ring(sc, products, angles, colors) {
    products.forEach((p, i) => {
      const a = angles[i];
      place(sc, p, Math.sin(a) * 0.43, 0.78, Math.cos(a) * 0.43, colors);
    });
  }

  // ---------- amazing offer (right) ----------
  {
    const deals = OFFERS.map(([c, s]) => deal(c, s, 25));
    const sc = { id: 'offers', title: 'پیشنهاد شگفت‌انگیز', sub: 'هر روز، فقط تا نیمه‌شب', x: 2.7, picks: [], products: deals, timer: true };
    sc.group = podium(sc.x, 'blush');
    ring(sc, deals.slice(0, 3), [-0.95, 0, 0.95]);
    place(sc, deals[3], -0.1, 1.0, 0.02);
    place(sc, deals[4], 0.12, 1.0, -0.02);
    // the live countdown, mounted on the poster behind
    sc.display = displayTexture();
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.14), new THREE.MeshBasicMaterial({ map: sc.display, transparent: true, toneMapped: false }));
    screen.position.set(sc.x, 1.63, 0.014);
    root.add(screen);
    list.push(sc);
  }

  // ---------- Yalda (left), or best sellers out of season ----------
  if (season === 'yalda') {
    const deals = YALDA.map(([c, s]) => deal(c, s, 30));
    const sc = { id: 'yalda', title: 'ویژه‌ی شب یلدا', sub: 'هدیه‌های یلدایی با تا ۴۰٪ تخفیف', x: -2.7, picks: [], products: deals };
    sc.group = podium(sc.x, 'velvet');
    place(sc, deals[0], 0, 1.0, 0, YALDA_COLORS);
    ring(sc, deals.slice(1), [-0.6, 0, 0.6], YALDA_COLORS);
    const g = sc.group;
    const at = (obj, a, r, y = 0.78) => {
      obj.position.set(Math.sin(a) * r, y, Math.cos(a) * r);
      g.add(obj);
      return obj;
    };
    at(pomegranate(0.065), 1.2, 0.42);
    at(pomegranate(0.055), -1.25, 0.43);
    at(pomegranate(0.05), 2.2, 0.4);
    for (const a of [1.75, -1.8, -2.6]) candles.push(at(candle(0.12 + Math.abs(a) * 0.02), a, 0.42));
    candles.push(at(candle(0.1, 0.03), 1.6, 0.2, 1.0));
    // on the floor beside the podium: the Divan of Hafez with a pomegranate, a watermelon slice, gifts
    const book = hafezBook();
    book.position.set(0.7, 0, 0.5);
    book.rotation.y = -0.5;
    g.add(book);
    const pb = pomegranate(0.06);
    pb.position.set(0.72, 0.05, 0.5);
    g.add(pb);
    const melon = watermelonSlice(0.13);
    melon.position.set(0.82, 0.0, 0.18);
    melon.rotation.y = -0.9;
    g.add(melon);
    const boxes = [giftBox(0.26, 0.2, 0.26, '#a3122c'), giftBox(0.18, 0.14, 0.18, '#f4ead8'), giftBox(0.13, 0.11, 0.13, '#7a0c22')];
    boxes[0].position.set(-0.72, 0, 0.42);
    boxes[1].position.set(-0.72, 0.2, 0.42);
    boxes[1].rotation.y = 0.5;
    boxes[2].position.set(-0.5, 0, 0.66);
    boxes[2].rotation.y = 0.3;
    boxes.forEach((b) => g.add(b));
    list.push(sc);
  } else {
    const best = ['face', 'lips', 'skin', 'perfume', 'hair'].map(bestSeller);
    const sc = { id: 'best', title: 'پرفروش‌ترین‌ها', sub: 'محبوب‌ترین‌های این هفته', x: -2.7, picks: [], products: best };
    sc.group = podium(sc.x, 'blush');
    ring(sc, best.slice(0, 3), [-0.95, 0, 0.95]);
    place(sc, best[3], -0.1, 1.0, 0.02);
    place(sc, best[4], 0.12, 1.0, -0.02);
    list.push(sc);
  }
  stock.build();
  root.add(stock.group);
  stock.group.traverse((o) => (o.userData.noShadow = true));

  // ---------- the labels that open each showcase ----------
  for (const sc of list) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = `show-btn show-${sc.id}`;
    b.dataset.show = sc.id;
    const icon = sc.id === 'offers' ? 'i-bolt' : sc.id === 'yalda' ? 'i-pom' : 'i-star';
    b.innerHTML = `<svg class="icon"><use href="#${icon}"/></svg><strong>${sc.title}</strong><span class="show-meta">${sc.timer ? untilMidnight() : sc.id === 'yalda' ? 'تا ۴۰٪ تخفیف' : 'محبوب‌ترین‌ها'}</span>`;
    layer.append(b);
    sc.btn = b;
    sc.meta = b.querySelector('.show-meta');
    sc.anchor = new THREE.Vector3(sc.x, 0.42, SHOWCASE_Z + 0.6);
  }

  let lastSec = -1;
  const v = new THREE.Vector3();
  return {
    list,
    stock,
    byId: (id) => list.find((s) => s.id === id),
    /** current countdown text for the "amazing offer" */
    timer: untilMidnight,
    update(t, cam, w, h, visible, wide) {
      for (const c of candles) flicker(c, t);
      const sec = Math.floor(Date.now() / 1000);
      if (sec !== lastSec) {
        lastSec = sec;
        const txt = untilMidnight();
        for (const sc of list)
          if (sc.timer) {
            sc.display.draw(txt);
            sc.meta.textContent = txt;
          }
      }
      for (const sc of list) {
        if (wide) {
          v.copy(sc.anchor).project(cam);
          sc.btn.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -50%)`;
        } else sc.btn.style.transform = '';
        sc.btn.tabIndex = visible > 0.5 ? 0 : -1;
      }
      layer.style.opacity = visible;
      layer.style.visibility = visible > 0.01 ? 'visible' : 'hidden';
    },
  };
}
