// Fake product generator. Deterministic: a sub-category always yields the same products, so the counts shown in the
// atelier panel match the products page. In the MVC project the server sends real products instead.
import { catalog, faDigits, findCategory, hashStr, rng } from './utils.js';

export const BRANDS = [
  { id: 'rozanda', name: 'رزاندا' },
  { id: 'lumiere', name: 'لومیر' },
  { id: 'violetta', name: 'ویولتا' },
  { id: 'nilofar', name: 'نیلوفر' },
  { id: 'artemis', name: 'آرتمیس' },
  { id: 'silka', name: 'سیلکا' },
  { id: 'perla', name: 'پرلا' },
  { id: 'adora', name: 'آدورا' },
  { id: 'blossom', name: 'بلوسم' },
  { id: 'mahrokh', name: 'ماهرخ' },
];

const TRAITS = ['مخملی', 'ماندگار', 'براق', 'مات', 'ابریشمی', 'ضدآب', 'آبرسان', 'روشن‌کننده', 'ملایم', 'حرفه‌ای', 'گیاهی', 'سبک'];
const SHADES = ['صورتی یاسی', 'رز طلایی', 'بنفش مخملی', 'هلویی', 'گلبهی', 'شرابی', 'نود', 'یاسی', 'آلبالویی', 'مرجانی'];
const SIZES = { pump: 'میلی‌لیتر', bottle: 'میلی‌لیتر', dropper: 'میلی‌لیتر', tube: 'میلی‌لیتر', perfume: 'میلی‌لیتر', jar: 'گرم', compact: 'گرم' };
const SIZE_VALUES = [15, 30, 50, 75, 100, 150, 200, 250];

/** Hue range of the pink → violet → peach family, in degrees. */
const HUES = [270, 285, 295, 305, 315, 325, 332, 340, 345];

function makeProducts(category, sub) {
  const r = rng(hashStr(`${category.id}/${sub.id}`));
  const count = 14 + Math.floor(r() * 22);
  const [pMin, pMax] = category.price;
  const shape = sub.shape2d || 'bottle';
  const unit = SIZES[shape];
  const list = [];
  for (let i = 0; i < count; i++) {
    const brand = BRANDS[Math.floor(r() * BRANDS.length)];
    const trait = TRAITS[Math.floor(r() * TRAITS.length)];
    const shaded = ['lipstick', 'polish', 'compact', 'mascara'].includes(shape);
    const variant = shaded
      ? `رنگ ${SHADES[Math.floor(r() * SHADES.length)]}`
      : unit
        ? `حجم ${faDigits(SIZE_VALUES[Math.floor(r() * SIZE_VALUES.length)])} ${unit}`
        : `مدل ${trait}`;
    const price = Math.round((pMin + Math.pow(r(), 1.7) * (pMax - pMin)) / 5000) * 5000;
    const hasDiscount = r() < 0.42;
    const discount = hasDiscount ? 5 + Math.floor(r() * 7) * 5 : 0;
    list.push({
      id: `${sub.id}-${i + 1}`,
      name: `${sub.name} ${trait} ${brand.name}`,
      variant,
      brand,
      category: category.id,
      sub: sub.id,
      shape,
      hue: HUES[Math.floor(r() * HUES.length)] + Math.floor(r() * 10),
      price: hasDiscount ? Math.round((price * (100 - discount)) / 100 / 1000) * 1000 : price,
      oldPrice: hasDiscount ? price : 0,
      discount,
      rating: Math.round((3.6 + r() * 1.4) * 10) / 10,
      reviews: 4 + Math.floor(Math.pow(r(), 2) * 900),
      inStock: r() > 0.12,
      isNew: r() < 0.18,
      popularity: r(),
      age: r(),
    });
  }
  return list;
}

const cache = new Map();

/** Products of one sub-category, or of a whole category when subId is empty. */
export function productsFor(categoryId, subId) {
  const key = `${categoryId}/${subId || '*'}`;
  if (cache.has(key)) return cache.get(key);
  const found = findCategory(categoryId);
  if (!found) return [];
  const { category } = found;
  const subs = subId ? category.subs.filter((s) => s.id === subId) : category.subs;
  const list = subs.flatMap((s) => makeProducts(category, s));
  cache.set(key, list);
  return list;
}

export const productCount = (categoryId, subId) => productsFor(categoryId, subId).length;

export { catalog };
