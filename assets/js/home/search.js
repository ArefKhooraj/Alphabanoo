// Search that walks you to the shelf: type what you are after, pick a result, and the camera flies to the right
// aisle and lights up the shelf row that carries it.
const norm = (s) =>
  s
    .replace(/ي/g, 'ی')
    .replace(/ك/g, 'ک')
    .replace(/[ً-ْ]/g, '')
    .replace(/[\s‌‏‎-]/g, '')
    .toLowerCase();

// words people type that are not in the names (phrases split by "/", matched one by one so
// "شاور ژل" never answers "رژ")
const EXTRA = {
  foundation: 'کرم پودر/کرمپودر', mascara: 'ریمل مژه/مژه', 'nail-polish': 'لاک', 'gel-polish': 'لاک', lipstick: 'رژ/ماتیک',
  'liquid-lipstick': 'رژ', gloss: 'لیپ گلاس', sun: 'کرم ضد آفتاب', 'tinted-spf': 'ضد آفتاب', 'clear-spf': 'ضد آفتاب',
  'women-perfume': 'ادکلن/عطر', 'men-perfume': 'ادکلن/عطر', deodorant: 'مام/اسپری', 'body-wash': 'شاور ژل',
  razor: 'تیغ', 'hair-color': 'رنگ مو', moisturizer: 'کرم آبرسان', serum: 'ویتامین سی', cleanser: 'ژل شستشو/فوم',
  toothbrush: 'مسواک', pads: 'نوار بهداشتی', shampoo: 'شامپو مو',
};
// every tail of a name that starts on a word: "رژ لب جامد" -> رژلبجامد, لبجامد, جامد
// (so "لب جامد" finds it, but "ژل" does not, although رژلب hides a ژل)
const tails = (name) => {
  const w = name.split(/[\s‌]+/).filter(Boolean);
  return w.map((_, i) => norm(w.slice(i).join('')));
};
const POPULAR = ['tinted-spf', 'lipstick', 'shampoo', 'women-perfume', 'serum', 'mascara'];

export function createSearch({ data, button, panel, onGo }) {
  const input = panel.querySelector('input');
  const head = panel.querySelector('.search-head');
  const list = panel.querySelector('.search-results');
  const index = [];
  for (const g of data.groups)
    for (const c of g.categories) {
      index.push({ catId: c.id, subId: '', name: c.name, path: `راهروی ${g.name}`, key: norm(c.name), words: tails(c.name) });
      for (const s of c.subs) index.push({ catId: c.id, subId: s.id, name: s.name, path: `${c.name} · راهروی ${g.name}`, key: norm(s.name), words: [...tails(s.name), ...(EXTRA[s.id] || '').split('/').flatMap(tails)] });
    }
  let results = [];
  let active = 0;

  const esc = (s) => s.replace(/[&<>]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[m]);
  function render(q) {
    const n = norm(q);
    if (!n) {
      results = POPULAR.map((id) => index.find((e) => e.subId === id)).filter(Boolean);
      head.textContent = 'پرجستجوها';
    } else {
      results = index
        .map((e) => ({ e, s: e.key.startsWith(n) ? 4 : e.words.some((k) => k.startsWith(n)) ? 3 : 0 }))
        .filter((x) => x.s)
        .sort((a, b) => b.s - a.s || a.e.key.length - b.e.key.length)
        .slice(0, 7)
        .map((x) => x.e);
      head.textContent = results.length ? 'در این قفسه‌ها پیدا می‌شود' : 'چیزی پیدا نشد؛ نام دیگری امتحان کنید';
    }
    active = 0;
    list.innerHTML = results
      .map(
        (r, i) => `<li><button type="button" class="search-item${i === 0 ? ' is-active' : ''}" data-i="${i}" role="option">
          <span class="si-text"><strong>${esc(r.name)}</strong><small>${esc(r.path)}</small></span>
          <span class="si-go">ببرم به قفسه <span aria-hidden="true">←</span></span></button></li>`,
      )
      .join('');
  }

  function setOpen(open) {
    panel.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
    if (open) {
      render(input.value);
      setTimeout(() => input.focus({ preventScroll: true }), 30);
    }
  }

  function pick(i) {
    const r = results[i];
    if (!r) return;
    setOpen(false);
    input.value = '';
    onGo(r.catId, r.subId);
  }

  function setActive(i) {
    const items = [...list.querySelectorAll('.search-item')];
    if (!items.length) return;
    active = (i + items.length) % items.length;
    items.forEach((b, k) => b.classList.toggle('is-active', k === active));
    items[active].scrollIntoView({ block: 'nearest' });
  }

  button.addEventListener('click', () => setOpen(panel.hidden));
  input.addEventListener('input', () => render(input.value));
  input.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown') setActive(active + 1), e.preventDefault();
    else if (e.key === 'ArrowUp') setActive(active - 1), e.preventDefault();
    else if (e.key === 'Enter') pick(active), e.preventDefault();
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('.search-item');
    if (b) pick(+b.dataset.i);
  });
  addEventListener('click', (e) => {
    if (!panel.hidden && !e.target.closest('.search-panel, .search-btn')) setOpen(false);
  });

  return {
    get open() {
      return !panel.hidden;
    },
    setOpen,
  };
}
