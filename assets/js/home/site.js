// The ordinary site below the store (as in design 8): categories, offers, banners, best sellers, shopping by need,
// new arrivals, a skincare set, brands, the magazine and reviews. Plain HTML,
// filled from the inline catalog. Cards are ordinary links (to the products page), as on any store.
import { fa, faDigits, reducedMotion } from '../shared/utils.js';
import { productsFor, BRANDS } from '../shared/products.js';
import { productSVG } from '../shared/illustrations.js';

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]);

/**
 * @param onAdd (product) add to the cart
 */
export function createSite({ data, onAdd }) {
  const root = $('.site-main');
  if (!root) return;
  const cats = data.groups.flatMap((g) => g.categories);
  const byId = new Map();

  const card = (p) => {
    byId.set(p.id, p);
    return `<article class="pcard" style="--h:${p.hue}">
    <a class="pcard-media" href="products.html?cat=${p.category}&amp;sub=${p.sub}" aria-label="${esc(p.name)}">
      ${p.discount ? `<span class="pcard-off">${fa(p.discount)}٪</span>` : ''}
      ${productSVG(p.shape, p.hue, `pc${p.id.replace(/[^a-z0-9]/gi, '')}`)}
    </a>
    <div class="pcard-body">
      <p class="pcard-brand">${esc(p.brand.name)}</p>
      <h3 class="pcard-name">${esc(p.name)}</h3>
      <div class="pcard-foot">
        <p class="pcard-price">${p.oldPrice ? `<del>${fa(p.oldPrice)}</del>` : ''}<strong>${fa(p.price)}<small> تومان</small></strong></p>
        <button class="pcard-add" type="button" data-id="${esc(p.id)}" aria-label="افزودن ${esc(p.name)} به سبد"${p.inStock ? '' : ' disabled'}><svg class="icon"><use href="#i-plus"/></svg></button>
      </div>
    </div>
  </article>`;
  };

  // offers: today's biggest discounts, one per category first
  const everything = cats.flatMap((c) => productsFor(c.id));
  const offers = everything.filter((p) => p.discount >= 20 && p.inStock).sort((a, b) => b.discount - a.discount || b.popularity - a.popularity);
  const seen = new Set();
  $('.offers .rail', root).innerHTML = offers
    .filter((p) => (seen.has(p.category) && seen.size < 12 ? false : (seen.add(p.category), true)))
    .slice(0, 12)
    .map(card)
    .join('');

  // ends at midnight
  const timerVal = $('.offers .timer-val', root);
  const tick = () => {
    const now = new Date();
    const end = new Date(now);
    end.setHours(24, 0, 0, 0);
    let s = Math.max(0, Math.floor((end - now) / 1000));
    const h = Math.floor(s / 3600);
    s -= h * 3600;
    const m = Math.floor(s / 60);
    s -= m * 60;
    timerVal.textContent = [h, m, s].map((n) => faDigits(String(n).padStart(2, '0'))).join(':');
  };
  tick();
  setInterval(tick, 1000);

  // best sellers, one tab per group
  const tabs = $('.best .tabs', root);
  const bestRail = $('#best-rail', root);
  tabs.innerHTML = data.groups
    .map((g, i) => `<button type="button" role="tab" id="tab-${g.id}" aria-selected="${i === 0}" aria-controls="best-rail" data-g="${g.id}">${esc(g.name)}</button>`)
    .join('');
  const showBest = (gid, animate) => {
    const g = data.groups.find((x) => x.id === gid);
    const list = g.categories.flatMap((c) => productsFor(c.id)).sort((a, b) => b.reviews - a.reviews).slice(0, 12);
    bestRail.innerHTML = list.map(card).join('');
    bestRail.setAttribute('aria-labelledby', `tab-${gid}`);
    bestRail.scrollLeft = 0;
    tabs.querySelectorAll('[role=tab]').forEach((t) => t.setAttribute('aria-selected', String(t.dataset.g === gid)));
    if (animate && !reducedMotion() && window.gsap) gsap.fromTo(bestRail.children, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.4, stagger: 0.03 });
  };
  tabs.addEventListener('click', (e) => {
    const t = e.target.closest('[role=tab]');
    if (t) showBest(t.dataset.g, true);
  });
  tabs.addEventListener('keydown', (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    const all = [...tabs.children];
    const i = all.indexOf(document.activeElement);
    const n = all[(i + (e.key === 'ArrowLeft' ? 1 : -1) + all.length) % all.length]; // RTL: left is next
    n.focus();
    showBest(n.dataset.g, true);
  });
  showBest(data.groups[0].id, false);

  // categories: a round picture of each, from its first sub-category's shape
  $('.cat-list', root).innerHTML = cats
    .map((c, i) => {
      const hue = 270 + ((i * 23) % 80);
      return `<li><a class="cat" href="products.html?cat=${c.id}" style="--h:${hue}">
        <span class="cat-art">${productSVG(c.subs[0].shape2d || 'bottle', hue, `cat${c.id}`)}</span>
        <strong>${esc(c.name)}</strong><small>${fa(c.subs.length)} زیردسته</small></a></li>`;
    })
    .join('');

  // new arrivals
  $('.fresh .rail', root).innerHTML = everything
    .filter((p) => p.isNew && p.inStock)
    .sort((a, b) => a.age - b.age)
    .slice(0, 12)
    .map(card)
    .join('');

  // a complete skincare set: cleanser, serum, moisturiser — the best rated of each, 15% off together
  const set = ['cleanser', 'serum', 'moisturizer']
    .map((sub) => productsFor('skin', sub).filter((p) => p.inStock).sort((a, b) => b.rating - a.rating)[0])
    .filter(Boolean);
  if (set.length === 3) {
    const sum = set.reduce((t, p) => t + p.price, 0);
    const price = Math.round((sum * 0.85) / 1000) * 1000;
    set.forEach((p) => byId.set(p.id, p));
    $('.bundle', root).innerHTML = `
      <div class="bundle-art">${set.map((p, i) => `<span style="--i:${i}">${productSVG(p.shape, p.hue, `set${i}`)}</span>`).join('')}</div>
      <div class="bundle-body">
        <p class="bundle-eyebrow"><svg class="icon"><use href="#i-gift"/></svg>ست پیشنهادی</p>
        <h2 id="bundle-title">ست کامل مراقبت پوست</h2>
        <p class="bundle-desc">شوینده، سرم و کرم مرطوب‌کننده؛ سه قدم یک روتین کامل، با هم ارزان‌تر.</p>
        <ol class="bundle-items">${set.map((p) => `<li><span>${esc(p.name)}</span><b>${fa(p.price)}</b></li>`).join('')}</ol>
        <div class="bundle-foot">
          <p class="bundle-price"><del>${fa(sum)}</del><strong>${fa(price)}<small> تومان</small></strong><span>۱۵٪ تخفیف ست</span></p>
          <button class="bundle-add" type="button" data-ids="${set.map((p) => esc(p.id)).join(' ')}"><svg class="icon"><use href="#i-bag"/></svg>افزودن هر سه به سبد</button>
        </div>
      </div>`;
  }

  // brands: a wordmark tile each (the server puts real logos here)
  $('.brand-list', root).innerHTML = BRANDS.map((b, i) => {
    const count = everything.filter((p) => p.brand.id === b.id).length;
    return `<li><a class="brand" href="products.html?brand=${b.id}" style="--h:${270 + ((i * 31) % 80)}">
      <span class="brand-mono">${esc(b.name[0])}</span>
      <span class="brand-name"><strong>${esc(b.name)}</strong><small dir="ltr">${b.id.toUpperCase()}</small></span>
      <span class="brand-count">${fa(count)} محصول</span></a></li>`;
  }).join('');

  // pictures for the hand-written parts (banners, needs, magazine): <span data-art="shape" data-hue="…">
  root.querySelectorAll('[data-art]').forEach((el, i) => {
    el.innerHTML = productSVG(el.dataset.art, +el.dataset.hue || 300, `art${i}`);
  });

  root.addEventListener('click', (e) => {
    const setBtn = e.target.closest('.bundle-add');
    if (setBtn) {
      setBtn.dataset.ids.split(' ').forEach((id) => byId.get(id) && onAdd(byId.get(id)));
      setBtn.classList.add('is-added');
      setTimeout(() => setBtn.classList.remove('is-added'), 1200);
      return;
    }
    const add = e.target.closest('.pcard-add');
    if (add) {
      const p = byId.get(add.dataset.id);
      if (!p) return;
      onAdd(p);
      add.classList.add('is-added');
      setTimeout(() => add.classList.remove('is-added'), 900);
    }
  });
}
