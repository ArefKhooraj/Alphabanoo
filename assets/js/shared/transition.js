// Page-to-page transitions. Needs <div class="wipe"> in the page and gsap loaded as a global.
//   default            → a disc grows from the click point (design 2: "liquid" wipe)
//   data-style=curtain → two velvet panels close from the sides (design 1); children .wipe-l / .wipe-r
// The next page starts covered (inline head script adds .wipe-in) and opens with wipeReveal().
const KEY = 'ab-wipe';

function flag(set) {
  try {
    if (set) sessionStorage.setItem(KEY, '1');
    else {
      const had = sessionStorage.getItem(KEY) === '1';
      sessionStorage.removeItem(KEY);
      return had;
    }
  } catch {
    return false;
  }
  return true;
}

const isCurtain = (el) => el.dataset.style === 'curtain';

export function wipeTo(url, x = innerWidth / 2, y = innerHeight / 2) {
  const el = document.querySelector('.wipe');
  const gsap = window.gsap;
  if (!el || !gsap) {
    location.href = url;
    return;
  }
  const done = () => {
    flag(true);
    location.href = url;
  };
  el.classList.add('is-active');
  if (isCurtain(el)) {
    gsap.set(el, { clipPath: 'none' });
    gsap.fromTo(el.querySelector('.wipe-r'), { xPercent: 102 }, { xPercent: 0, duration: 0.9, ease: 'power3.inOut' });
    gsap.fromTo(el.querySelector('.wipe-l'), { xPercent: -102 }, { xPercent: 0, duration: 0.9, ease: 'power3.inOut', onComplete: done });
    return;
  }
  gsap.fromTo(
    el,
    { clipPath: `circle(0px at ${x}px ${y}px)` },
    { clipPath: `circle(${Math.hypot(innerWidth, innerHeight)}px at ${x}px ${y}px)`, duration: 0.85, ease: 'power3.inOut', onComplete: done },
  );
}

/** Call once on load. If we arrived through a transition, the page starts covered and opens. */
export function wipeReveal(delay = 0.1) {
  const el = document.querySelector('.wipe');
  const gsap = window.gsap;
  const arrived = flag(false);
  if (!el || !arrived || !gsap) {
    document.documentElement.classList.remove('wipe-in');
    return;
  }
  el.classList.add('is-active');
  document.documentElement.classList.remove('wipe-in');
  const end = () => el.classList.remove('is-active');
  if (isCurtain(el)) {
    gsap.set(el, { clipPath: 'none' });
    gsap.fromTo(el.querySelector('.wipe-r'), { xPercent: 0 }, { xPercent: 102, duration: 1.1, delay, ease: 'power3.inOut' });
    gsap.fromTo(el.querySelector('.wipe-l'), { xPercent: 0 }, { xPercent: -102, duration: 1.1, delay, ease: 'power3.inOut', onComplete: end });
    return;
  }
  const r = Math.hypot(innerWidth, innerHeight);
  gsap.fromTo(el, { clipPath: `circle(${r}px at 50% 50%)` }, { clipPath: 'circle(0px at 50% 50%)', duration: 0.95, delay, ease: 'power3.inOut', onComplete: end });
}

// Back/forward cache restores a page exactly as it was left, covered by the transition: open it again.
window.addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  const el = document.querySelector('.wipe');
  if (!el) return;
  el.classList.remove('is-active');
  if (isCurtain(el)) {
    el.querySelector('.wipe-r')?.style.setProperty('transform', 'translateX(102%)');
    el.querySelector('.wipe-l')?.style.setProperty('transform', 'translateX(-102%)');
  } else el.style.clipPath = 'circle(0px at 50% 50%)';
});
