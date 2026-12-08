// Canvas-drawn textures for the bright boutique: halo-lit lettering, light marble, panelled walls, soft glows,
// shelf lighting, gold rails and tile panels.
// Everything is generated at start-up, so the page needs no image files.
import * as THREE from 'three';
import { productSVG } from '../shared/illustrations.js';

const FONT = 'Vazirmatn, Tahoma, sans-serif';

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function tex(c, { srgb = true, repeat } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}

/** Neon lettering on a transparent background: a coloured halo with a near-white core. */
export function neonText(text, { w = 1024, h = 256, size = 150, weight = 800, color = '#ff4fa3', core = '#fff3fa', sub, subSize = 46, subColor = '#f3c8ff' } = {}) {
  const [c, ctx] = canvas(w, h);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cy = sub ? h * 0.42 : h * 0.52;
  ctx.font = `${weight} ${size}px ${FONT}`;
  for (const [blur, alpha] of [
    [size * 0.55, 0.7],
    [size * 0.25, 0.9],
  ]) {
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.fillText(text, w / 2, cy);
  }
  ctx.globalAlpha = 1;
  ctx.shadowBlur = size * 0.08;
  ctx.shadowColor = color;
  ctx.fillStyle = core;
  ctx.fillText(text, w / 2, cy);
  if (sub) {
    ctx.direction = 'ltr';
    ctx.font = `600 ${subSize}px ${FONT}`;
    ctx.shadowBlur = subSize * 0.5;
    ctx.shadowColor = subColor;
    ctx.fillStyle = subColor;
    ctx.letterSpacing = `${Math.round(subSize * 0.45)}px`;
    ctx.fillText(sub, w / 2, h * 0.84);
  }
  return tex(c);
}

/** Shelf header sign: a white lacquered strip, the name in plum with a pink rule and a thin gold edge. */
export function fasciaSign(text) {
  const [c, ctx] = canvas(1024, 144);
  const g = ctx.createLinearGradient(0, 0, 0, 144);
  g.addColorStop(0, '#fffdfb');
  g.addColorStop(1, '#f3ebe6');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 144);
  const gold = ctx.createLinearGradient(0, 0, 1024, 0);
  gold.addColorStop(0, '#b88a48');
  gold.addColorStop(0.5, '#f1d699');
  gold.addColorStop(1, '#b88a48');
  ctx.fillStyle = gold;
  ctx.fillRect(0, 134, 1024, 10);
  ctx.fillRect(0, 0, 1024, 4);
  if (text) {
    ctx.direction = 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 66px ${FONT}`;
    ctx.fillStyle = '#5b1f66';
    ctx.fillText(text, 512, 66);
    ctx.fillStyle = '#e0559b';
    const w = Math.min(ctx.measureText(text).width, 900);
    ctx.fillRect(512 - w / 2, 108, w, 4);
  } else {
    // unlabeled bays carry a quiet repeating brand mark
    ctx.font = `600 32px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(140,90,120,.42)';
    ctx.direction = 'ltr';
    ctx.letterSpacing = '14px';
    ctx.textAlign = 'center';
    ctx.fillText('ALPHABANO  ·  BEAUTY  ·  ALPHABANO', 512, 70);
  }
  return tex(c);
}

/** Halo-lit lettering for the far wall: plum letters standing off the wall, a soft pink light behind them. */
export function haloText(text, { w = 1024, h = 256, size = 150, sub, subSize = 40 } = {}) {
  const [c, ctx] = canvas(w, h);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cy = sub ? h * 0.42 : h * 0.52;
  ctx.font = `900 ${size}px ${FONT}`;
  // the halo on the wall behind the letters
  ctx.shadowColor = 'rgba(255,120,185,.95)';
  ctx.shadowBlur = size * 0.32;
  ctx.fillStyle = '#ff8cc4';
  ctx.fillText(text, w / 2, cy);
  ctx.shadowBlur = size * 0.12;
  ctx.fillText(text, w / 2, cy);
  // the letters themselves, with a slight edge so they read as solid
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#4a1556';
  ctx.fillText(text, w / 2, cy);
  const face = ctx.createLinearGradient(0, cy - size / 2, 0, cy + size / 2);
  face.addColorStop(0, '#7a2a88');
  face.addColorStop(1, '#521860');
  ctx.fillStyle = face;
  ctx.fillText(text, w / 2 - 2, cy - 2);
  if (sub) {
    ctx.direction = 'ltr';
    ctx.font = `600 ${subSize}px ${FONT}`;
    ctx.letterSpacing = `${Math.round(subSize * 0.45)}px`;
    ctx.fillStyle = '#b8894a';
    ctx.fillText(sub, w / 2, h * 0.86);
  }
  return tex(c);
}

/** Hanging aisle sign: a cream lightbox with a gold frame, the group name in plum and its English name in pink. */
export function hangingSign(text, sub) {
  const W = 1024;
  const H = 256;
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#fffefc');
  g.addColorStop(1, '#f6eee9');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const gold = ctx.createLinearGradient(0, 0, W, H);
  gold.addColorStop(0, '#b4843f');
  gold.addColorStop(0.45, '#f4dca2');
  gold.addColorStop(1, '#a87a38');
  ctx.strokeStyle = gold;
  ctx.lineWidth = 14;
  ctx.strokeRect(7, 7, W - 14, H - 14);
  ctx.lineWidth = 2;
  ctx.strokeRect(26, 26, W - 52, H - 52);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `900 112px ${FONT}`;
  ctx.fillStyle = '#5b1f66';
  ctx.fillText(text, W / 2, H * 0.42);
  ctx.direction = 'ltr';
  ctx.font = `600 32px ${FONT}`;
  ctx.letterSpacing = '14px';
  ctx.fillStyle = '#d6508f';
  ctx.fillText(sub, W / 2, H * 0.8);
  return tex(c);
}

/** Wall: blush plaster above, panelled wainscot with a gold dado rail below, darker into the corners. */
export function wallTexture({ height = 7.4, panel = 2.7 } = {}) {
  const W = 512;
  const H = 1024;
  const [c, ctx] = canvas(W, H);
  const y = (m) => H - (m / height) * H;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#ead0d6');
  g.addColorStop(0.08, '#f4dde2');
  g.addColorStop(0.7, '#f6e0e4');
  g.addColorStop(1, '#efd5da');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // wainscot up to 1.1 m: a raised panel with light and shadow edges
  const top = y(1.1);
  ctx.fillStyle = '#f8e7ea';
  ctx.fillRect(0, top, W, H - top);
  const px = W * 0.08;
  const pw = W * 0.84;
  const pt = y(0.95);
  const pb = y(0.22);
  ctx.strokeStyle = 'rgba(120,60,80,.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(px, pt, pw, pb - pt);
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 2;
  ctx.strokeRect(px + 3, pt + 3, pw - 6, pb - pt - 6);
  // gold dado rail and a white skirting board
  const gold = ctx.createLinearGradient(0, top - 8, 0, top + 6);
  gold.addColorStop(0, '#f3d89c');
  gold.addColorStop(1, '#a9793a');
  ctx.fillStyle = gold;
  ctx.fillRect(0, top - 7, W, 12);
  ctx.fillStyle = '#fbf6f2';
  ctx.fillRect(0, y(0.16), W, H - y(0.16));
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.fillRect(0, y(0.16), W, 3);
  // a shadow line where the ceiling cove meets the wall
  const cove = ctx.createLinearGradient(0, 0, 0, H * 0.05);
  cove.addColorStop(0, 'rgba(90,40,60,.25)');
  cove.addColorStop(1, 'rgba(90,40,60,0)');
  ctx.fillStyle = cove;
  ctx.fillRect(0, 0, W, H * 0.05);
  const t = tex(c);
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

/** Polished light marble: large cream slabs, each with soft grey and gold veining, and fine grout lines. */
export function floorTexture() {
  const S = 2048;
  const [c, ctx] = canvas(S, S);
  const tiles = 2;
  const ts = S / tiles;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < tiles; i++)
    for (let j = 0; j < tiles; j++) {
      const x0 = i * ts;
      const y0 = j * ts;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x0, y0, ts, ts);
      ctx.clip();
      const base = ctx.createLinearGradient(x0, y0, x0 + ts, y0 + ts);
      const l = ((i + j) % 2 ? 88 : 91) + rnd() * 1.5;
      base.addColorStop(0, `hsl(${30 + rnd() * 10} 30% ${l}%)`);
      base.addColorStop(1, `hsl(${20 + rnd() * 10} 22% ${l - 2.5}%)`);
      ctx.fillStyle = base;
      ctx.fillRect(x0, y0, ts, ts);
      // cloudy patches
      for (let k = 0; k < 14; k++) {
        const cx = x0 + rnd() * ts;
        const cy = y0 + rnd() * ts;
        const r = 80 + rnd() * 260;
        const cl = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        cl.addColorStop(0, `rgba(${rnd() < 0.5 ? '170,150,140' : '255,255,255'},${0.06 + rnd() * 0.07})`);
        cl.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = cl;
        ctx.fillRect(x0, y0, ts, ts);
      }
      // veins: a few long wandering lines, each drawn soft then sharp
      const dir = rnd() * Math.PI;
      for (let k = 0; k < 7; k++) {
        let x = x0 + rnd() * ts;
        let y = y0 + rnd() * ts;
        let a = dir + (rnd() - 0.5) * 0.8;
        const pts = [[x, y]];
        for (let s = 0; s < 60; s++) {
          a += (rnd() - 0.5) * 0.5;
          x += Math.cos(a) * 22;
          y += Math.sin(a) * 22;
          pts.push([x, y]);
        }
        const goldVein = rnd() < 0.3;
        for (const [wdt, alpha] of [
          [7 + rnd() * 6, 0.05],
          [1.2 + rnd() * 1.4, goldVein ? 0.35 : 0.22],
        ]) {
          ctx.beginPath();
          pts.forEach(([px, py], n) => (n ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
          ctx.strokeStyle = goldVein ? `rgba(190,150,90,${alpha})` : `rgba(120,110,115,${alpha})`;
          ctx.lineWidth = wdt;
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  ctx.strokeStyle = 'rgba(140,118,110,.55)';
  ctx.lineWidth = 5;
  for (let i = 0; i <= tiles; i++) {
    ctx.beginPath();
    ctx.moveTo(i * ts, 0);
    ctx.lineTo(i * ts, S);
    ctx.moveTo(0, i * ts);
    ctx.lineTo(S, i * ts);
    ctx.stroke();
  }
  return tex(c, { repeat: [1, 1] });
}

/** Radial soft glow, white in the middle, used additively for halos and light pools. */
export function glowTexture() {
  const [c, ctx] = canvas(128, 128);
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return tex(c, { srgb: false });
}

/** Elongated glow: bright along the middle line, fading to the long edges. */
export function stripGlowTexture() {
  const [c, ctx] = canvas(16, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,1)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  return tex(c, { srgb: false });
}

/**
 * Light falling on a bay's back panel: each shelf is lit by the LED under the board above it,
 * so every row is brightest at the top and darkens downwards. Darker near the uprights.
 */
export function shelfLightTexture(rows, panelH) {
  const W = 128;
  const H = 512;
  const [c, ctx] = canvas(W, H);
  const img = ctx.createImageData(W, H);
  for (let py = 0; py < H; py++) {
    const y = (1 - py / H) * panelH;
    let v = 0.06;
    for (let r = 0; r < rows.length; r++) {
      const top = rows[r + 1] ?? panelH;
      if (y >= rows[r] && y < top) {
        const t = (y - rows[r]) / (top - rows[r]);
        v = r === rows.length - 1 ? 0.08 + 0.2 * t : 0.12 + 0.88 * Math.pow(t, 2.2);
        // contact shading where the products stand against the back panel
        const above = y - rows[r];
        if (above < 0.07) v *= 0.35 + 0.65 * (above / 0.07);
      }
    }
    for (let px = 0; px < W; px++) {
      const u = px / (W - 1);
      const edge = Math.min(1, Math.min(u, 1 - u) / 0.12);
      const k = v * (0.45 + 0.55 * edge);
      const i = (py * W + px) * 4;
      img.data[i] = 255 * k;
      img.data[i + 1] = 228 * k + 14 * k * k;
      img.data[i + 2] = 200 * k + 22 * k * k;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return tex(c);
}

/** Directory tile: a frosted white panel with a blush gradient and a fine gold border. */
export function tileTexture(aspect) {
  const H = 256;
  const W = Math.round(H * aspect);
  const [c, ctx] = canvas(W, H);
  const r = 30;
  const path = (inset) => {
    ctx.beginPath();
    ctx.roundRect(inset, inset, W - inset * 2, H - inset * 2, r - inset * 0.5);
  };
  ctx.shadowColor = 'rgba(120,40,90,.25)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  const g = ctx.createLinearGradient(W, 0, 0, H);
  g.addColorStop(0, '#fffafc');
  g.addColorStop(1, '#fbe3ee');
  path(8);
  ctx.fillStyle = g;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  const gold = ctx.createLinearGradient(0, 0, W, H);
  gold.addColorStop(0, '#c09050');
  gold.addColorStop(0.5, '#f2d9a0');
  gold.addColorStop(1, '#b48444');
  ctx.lineWidth = 3;
  ctx.strokeStyle = gold;
  path(10);
  ctx.stroke();
  return tex(c);
}

export const fontsReady = () =>
  Promise.all(['800 70px Vazirmatn', '600 34px Vazirmatn', '900 150px Vazirmatn'].map((f) => document.fonts.load(f))).catch(() => {});

/** Shelf-edge price rail: a brushed gold lip with a small white price ticket every few products. */
export function priceRailTexture() {
  const [c, ctx] = canvas(1024, 32);
  const g = ctx.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, '#f6e0ad');
  g.addColorStop(0.5, '#d2a862');
  g.addColorStop(1, '#9c7034');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 32);
  for (let x = 30; x < 1000; x += 90 + ((x * 7) % 40)) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, 5, 44, 21);
    ctx.fillStyle = '#e0559b';
    ctx.fillRect(x, 5, 5, 21);
    ctx.fillStyle = '#3a1640';
    ctx.fillRect(x + 11, 9, 25, 5);
    ctx.fillRect(x + 11, 18, 15, 3);
  }
  return tex(c);
}

const POSTERS = [
  { shape: 'perfume', hue: 320, kicker: 'کالکشن جدید', title: 'رایحه‌ی بهار', foot: 'عطرهای زنانه و مردانه' },
  { shape: 'lipstick', hue: 340, kicker: 'فقط این هفته', title: 'تا ۳۰٪ تخفیف', foot: 'رژلب‌های مات و براق' },
  { shape: 'dropper', hue: 285, kicker: 'روتین پوست', title: 'درخشش طبیعی', foot: 'سرم‌ها و آبرسان‌ها' },
  { shape: 'pump', hue: 300, kicker: 'مراقبت روزانه', title: 'لطافت هر روز', foot: 'شوینده‌ها و لوسیون‌ها' },
];

/** End-cap promotion poster. The texture is usable at once; the product picture is drawn in when it loads. */
export function posterTexture(i) {
  const p = POSTERS[i % POSTERS.length];
  const W = 512;
  const H = 1024;
  const [c, ctx] = canvas(W, H);
  const t = tex(c);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, `hsl(${p.hue} 70% 96%)`);
  g.addColorStop(0.6, `hsl(${p.hue} 55% 90%)`);
  g.addColorStop(1, `hsl(${p.hue} 45% 84%)`);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(W / 2, H * 0.5, 0, W / 2, H * 0.5, W * 0.55);
  halo.addColorStop(0, 'rgba(255,255,255,.9)');
  halo.addColorStop(1, 'transparent');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#c99a55';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#d6508f';
  ctx.font = `600 34px ${FONT}`;
  ctx.fillText(p.kicker, W / 2, 120);
  ctx.fillStyle = '#4a1556';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText(p.title, W / 2, 205);
  ctx.font = `500 30px ${FONT}`;
  ctx.fillStyle = 'rgba(74,21,86,.75)';
  ctx.fillText(p.foot, W / 2, H - 150);
  ctx.font = `800 40px ${FONT}`;
  ctx.fillStyle = '#b8894a';
  ctx.fillText('Alphabano', W / 2, H - 80);
  const svg = productSVG(p.shape, p.hue, `poster${i}`).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="440" height="440" ');
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, W / 2 - 220, H * 0.5 - 250);
    t.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return t;
}

// ---------- showcases and the Yalda season ----------

function pomegranate(ctx, x, y, r, tilt = 0) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(tilt);
  // crown
  ctx.fillStyle = '#7a0c22';
  ctx.beginPath();
  ctx.moveTo(-r * 0.28, -r * 0.82);
  for (let k = 0; k <= 5; k++) ctx.lineTo(-r * 0.28 + (k * r * 0.56) / 5, -r * (k % 2 ? 1.18 : 0.98));
  ctx.lineTo(r * 0.28, -r * 0.82);
  ctx.fill();
  const g = ctx.createRadialGradient(-r * 0.35, -r * 0.35, r * 0.1, 0, 0, r);
  g.addColorStop(0, '#ff5a6e');
  g.addColorStop(0.55, '#c8102e');
  g.addColorStop(1, '#6e0a1d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.38, -r * 0.42, r * 0.18, r * 0.1, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function seeds(ctx, x0, y0, w, h, n, seed = 3) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < n; i++) {
    const x = x0 + r() * w;
    const y = y0 + r() * h;
    const g = ctx.createRadialGradient(x - 2, y - 3, 1, x, y, 9);
    g.addColorStop(0, '#ff8a9a');
    g.addColorStop(1, '#a0102a');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(x, y, 6, 9, r() * 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Yalda end-cap poster: deep pomegranate red with gold lettering. */
export function yaldaPoster() {
  const W = 512;
  const H = 1024;
  const [c, ctx] = canvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#8e1430');
  g.addColorStop(0.6, '#5e0b1f');
  g.addColorStop(1, '#3a0614');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // a soft candle light in the middle
  const halo = ctx.createRadialGradient(W / 2, H * 0.52, 0, W / 2, H * 0.52, W * 0.6);
  halo.addColorStop(0, 'rgba(255,190,120,.45)');
  halo.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#d9b26a';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.lineWidth = 1.5;
  ctx.strokeRect(34, 34, W - 68, H - 68);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f3d79c';
  ctx.font = `600 32px ${FONT}`;
  ctx.fillText('بلندترین شب سال', W / 2, 118);
  ctx.fillStyle = '#fff3df';
  ctx.font = `900 76px ${FONT}`;
  ctx.fillText('شب یلدا', W / 2, 205);
  ctx.font = `800 40px ${FONT}`;
  ctx.fillText('مبارک', W / 2, 262);
  seeds(ctx, 90, 640, 330, 70, 26);
  pomegranate(ctx, W / 2 - 70, 520, 96, -0.15);
  pomegranate(ctx, W / 2 + 95, 560, 70, 0.25);
  ctx.fillStyle = '#f3d79c';
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('تا ۴۰٪ تخفیف', W / 2, H - 200);
  ctx.font = `500 28px ${FONT}`;
  ctx.fillStyle = 'rgba(255,240,225,.8)';
  ctx.fillText('هدیه‌های یلدایی Alphabano', W / 2, H - 150);
  ctx.font = `800 36px ${FONT}`;
  ctx.fillStyle = '#d9b26a';
  ctx.fillText('Alphabano', W / 2, H - 80);
  return tex(c);
}

/** "Amazing offer" end-cap poster; the live countdown is a separate display mounted on it. */
export function offersPoster() {
  const W = 512;
  const H = 1024;
  const [c, ctx] = canvas(W, H);
  const t = tex(c);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#e0559b');
  g.addColorStop(1, '#7a2d9e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const halo = ctx.createRadialGradient(W / 2, H * 0.42, 0, W / 2, H * 0.42, W * 0.55);
  halo.addColorStop(0, 'rgba(255,255,255,.55)');
  halo.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = '#f2d9a0';
  ctx.lineWidth = 4;
  ctx.strokeRect(22, 22, W - 44, H - 44);
  ctx.direction = 'rtl';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe3f0';
  ctx.font = `700 32px ${FONT}`;
  ctx.fillText('هر روز تا نیمه‌شب', W / 2, 112);
  ctx.fillStyle = '#ffffff';
  ctx.font = `900 64px ${FONT}`;
  ctx.fillText('پیشنهاد', W / 2, 190);
  ctx.fillText('شگفت‌انگیز', W / 2, 262);
  ctx.font = `600 26px ${FONT}`;
  ctx.fillStyle = 'rgba(255,255,255,.85)';
  ctx.fillText('زمان باقی‌مانده', W / 2, H - 236);
  const svg = productSVG('perfume', 320, 'offers').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="330" height="330" ');
  const img = new Image();
  img.onload = () => {
    ctx.drawImage(img, W / 2 - 165, 300);
    t.needsUpdate = true;
  };
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  return t;
}

/** A small digital display; draw(text) repaints it. */
export function displayTexture(w = 512, h = 128) {
  const [c, ctx] = canvas(w, h);
  const t = tex(c);
  t.draw = (text) => {
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#2a0d30';
    ctx.beginPath();
    ctx.roundRect(4, 4, w - 8, h - 8, 22);
    ctx.fill();
    ctx.strokeStyle = '#f2d9a0';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#ff6fb5';
    ctx.shadowBlur = 16;
    ctx.direction = 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(h * 0.56)}px ${FONT}`;
    ctx.fillText(text, w / 2, h * 0.54);
    ctx.shadowBlur = 0;
    t.needsUpdate = true;
  };
  return t;
}

/** A soft pink-white rectangle of light, for showing which shelf row was found. */
export function rowGlowTexture() {
  const [c, ctx] = canvas(256, 64);
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.35, 'rgba(255,255,255,.85)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 64);
  const s = ctx.createLinearGradient(0, 0, 256, 0);
  s.addColorStop(0, 'rgba(0,0,0,1)');
  s.addColorStop(0.08, 'rgba(0,0,0,0)');
  s.addColorStop(0.92, 'rgba(0,0,0,0)');
  s.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = s;
  ctx.fillRect(0, 0, 256, 64);
  return tex(c, { srgb: false });
}
