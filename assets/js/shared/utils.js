// Small helpers shared by every page of the store.

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';

/** 1250000 → «۱٬۲۵۰٬۰۰۰» */
export const fa = (n) => Number(n).toLocaleString('fa-IR');

/** Replaces latin digits inside any string with Persian ones. */
export const faDigits = (s) => String(s).replace(/\d/g, (d) => FA_DIGITS[d]);

/** Stable 32-bit hash of a string (FNV-1a). */
export function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Seeded random generator (mulberry32): the same seed always gives the same sequence. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The store's data (groups → categories → sub-categories) comes with the page itself: the server view writes it as
// JSON into <script type="application/json" id="store-data">. Parsed once, on first use.
let data = null;
export const catalog = () => (data ??= JSON.parse(document.getElementById('store-data').textContent));

export function findCategory(id) {
  for (const group of catalog().groups) {
    for (const category of group.categories) {
      if (category.id === id) return { group, category };
    }
  }
  return null;
}

export const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** localStorage that never throws (private windows, blocked storage). */
export const store = {
  get(key, fallback) {
    try {
      const v = localStorage.getItem(key);
      return v == null ? fallback : JSON.parse(v);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* storage unavailable: keep working without it */
    }
  },
};
