// Standing in front of a category's shelf: every shelf row is one sub-category and carries a lit shelf tag.
// Pointing at a tag makes that row's products step forward; choosing it opens the products page.
import * as THREE from 'three';
import { productCount } from '../shared/products.js';
import { fa } from '../shared/utils.js';

export function createBayView({ hall, ui, onBack, onChoose }) {
  const gsap = window.gsap;
  const el = {
    info: ui.querySelector('.bay-info'),
    eyebrow: ui.querySelector('.bay-eyebrow'),
    title: ui.querySelector('.bay-title'),
    desc: ui.querySelector('.bay-desc'),
    all: [...ui.querySelectorAll('.bay-all')],
    back: ui.querySelector('.bay-back'),
    tags: ui.querySelector('.bay-tags'),
  };
  let bay = null;
  let tags = [];
  const v = new THREE.Vector3();

  function lift(ri, to, opts = {}) {
    const row = bay.rows[ri];
    const b = bay;
    gsap.to(row, { lift: to, duration: 0.35, ease: to ? 'back.out(2)' : 'power2.out', overwrite: true, ...opts, onUpdate: () => hall.touchRow(b, ri) });
  }

  function show(next) {
    bay = next;
    hall.stock.focus(bay.id); // this bay's products at full detail
    const { cat, group } = bay;
    el.eyebrow.textContent = `راهروی ${group.name}`;
    el.title.textContent = cat.name;
    el.desc.textContent = cat.desc;
    for (const a of el.all) a.innerHTML = `مشاهده‌ی همه‌ی ${cat.name} <span aria-hidden="true">←</span>`;
    const n = bay.rows.length;
    el.tags.innerHTML = cat.subs
      .map(
        (s, i) => `<button type="button" class="tag" data-sub="${s.id}" data-row="${n - 1 - i}">
          <span class="tag-name">${s.name}</span><span class="tag-count">${fa(productCount(cat.id, s.id))} کالا</span></button>`,
      )
      .join('');
    tags = [...el.tags.children];
    tags.forEach((t) => {
      const ri = +t.dataset.row;
      t.addEventListener('pointerenter', () => lift(ri, 1));
      t.addEventListener('pointerleave', () => lift(ri, 0));
      t.addEventListener('focus', () => lift(ri, 1));
      t.addEventListener('blur', () => lift(ri, 0));
    });
    ui.hidden = false;
    document.body.classList.add('is-bay');
    gsap.fromTo([el.info, el.all[1]], { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.7, ease: 'expo.out' });
    gsap.fromTo(tags, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.55, stagger: 0.07, ease: 'back.out(1.8)', delay: 0.1 });
    // the shelf greets you: rows bob forward from the top down
    tags.forEach((t, i) => lift(+t.dataset.row, 1, { duration: 0.25, yoyo: true, repeat: 1, delay: 0.1 + i * 0.07, ease: 'power2.out' }));
    setTimeout(() => el.back.focus({ preventScroll: true }), 400);
  }

  /** The search found this row: its tag pulses, its products bob and a soft light sweeps over it. */
  function highlight(ri) {
    if (!bay || ri < 0) return;
    const tag = tags.find((t) => +t.dataset.row === ri);
    if (tag) {
      tag.classList.add('is-found');
      setTimeout(() => tag.classList.remove('is-found'), 3600);
    }
    lift(ri, 1, { duration: 0.32, yoyo: true, repeat: 3, ease: 'power2.inOut' });
    hall.placeRowGlow(bay, ri);
    gsap.fromTo(hall.rowGlow.material, { opacity: 0 }, { opacity: 0.85, duration: 0.6, yoyo: true, repeat: 3, ease: 'sine.inOut', onComplete: () => (hall.rowGlow.visible = false) });
  }

  function hide() {
    if (!bay) return;
    gsap.killTweensOf(hall.rowGlow.material);
    hall.rowGlow.visible = false;
    bay.rows.forEach((_, ri) => lift(ri, 0));
    document.body.classList.remove('is-bay');
    gsap.to([el.info, el.all[1], ...tags], { opacity: 0, duration: 0.3, onComplete: () => (ui.hidden = true) });
    bay = null;
  }

  ui.addEventListener('click', (e) => {
    if (!bay) return;
    const tag = e.target.closest('.tag');
    if (tag) return onChoose?.(bay, tag.dataset.sub, +tag.dataset.row, e.clientX, e.clientY);
    if (e.target.closest('.bay-all')) return onChoose?.(bay, '', 3, e.clientX, e.clientY);
    if (e.target.closest('.bay-back')) onBack?.();
  });

  return {
    show,
    hide,
    highlight,
    get bay() {
      return bay;
    },
    update(cam, w, h) {
      if (!bay) return;
      for (const t of tags) {
        const row = bay.rows[+t.dataset.row];
        v.set(bay.faceX + bay.n * 0.43, row.y - 0.005, bay.zc);
        v.project(cam);
        t.style.left = `${(v.x * 0.5 + 0.5) * w}px`;
        t.style.top = `${(-v.y * 0.5 + 0.5) * h}px`;
      }
    },
  };
}
