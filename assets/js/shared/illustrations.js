// Product illustrations drawn as SVG, standing in for product photos until real ones exist.
// productSVG(shape, hue, uid) → an <svg> string; `uid` keeps gradient ids unique on the page.

const hsl = (h, s, l, a = 1) => `hsla(${h}, ${s}%, ${l}%, ${a})`;

function defs(u, h) {
  return `<defs>
    <linearGradient id="${u}b" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${hsl(h, 70, 62)}"/><stop offset=".45" stop-color="${hsl(h, 85, 78)}"/><stop offset="1" stop-color="${hsl(h, 60, 52)}"/>
    </linearGradient>
    <linearGradient id="${u}l" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${hsl(h, 90, 66)}"/><stop offset="1" stop-color="${hsl(h, 80, 44)}"/>
    </linearGradient>
    <linearGradient id="${u}g" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#e2a98c"/><stop offset=".4" stop-color="#fbe0cf"/><stop offset=".7" stop-color="#e9b79c"/><stop offset="1" stop-color="#c98e6e"/>
    </linearGradient>
    <linearGradient id="${u}w" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#fff" stop-opacity=".55"/><stop offset=".35" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".3"/>
    </linearGradient>
    <linearGradient id="${u}d" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${hsl(h, 45, 22)}"/><stop offset=".5" stop-color="${hsl(h, 40, 38)}"/><stop offset="1" stop-color="${hsl(h, 45, 18)}"/>
    </linearGradient>
  </defs>`;
}

const shadow = `<ellipse cx="100" cy="182" rx="46" ry="7" fill="#1a0526" opacity=".35"/>`;
const shine = (x, y, w, h, u) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${w / 2}" fill="url(#${u}w)" opacity=".9"/>`;

const SHAPES = {
  lipstick: (u) => `
    <rect x="74" y="118" width="52" height="62" rx="6" fill="url(#${u}g)"/>
    <rect x="80" y="96" width="40" height="26" rx="3" fill="url(#${u}g)" opacity=".9"/>
    <path d="M84 98 V58 Q84 50 92 46 L116 36 V98 Z" fill="url(#${u}l)"/>
    ${shine(88, 52, 6, 42, u)}
    <rect x="74" y="140" width="52" height="4" fill="#fff" opacity=".35"/>`,
  compact: (u) => `
    <ellipse cx="100" cy="150" rx="62" ry="22" fill="url(#${u}g)"/>
    <rect x="38" y="128" width="124" height="22" fill="url(#${u}g)"/>
    <ellipse cx="100" cy="128" rx="62" ry="22" fill="url(#${u}b)"/>
    <ellipse cx="100" cy="128" rx="50" ry="16" fill="url(#${u}l)"/>
    <ellipse cx="88" cy="124" rx="18" ry="5" fill="#fff" opacity=".35"/>
    <path d="M40 120 Q40 40 100 34 Q160 40 160 120 Z" fill="url(#${u}g)" opacity=".95"/>
    <path d="M50 116 Q52 50 100 44 Q148 50 150 116 Z" fill="#fff6fb" opacity=".85"/>
    <path d="M60 104 Q66 62 96 54" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none" opacity=".8"/>`,
  mascara: (u) => `
    <g transform="rotate(-18 100 110)">
      <rect x="86" y="96" width="28" height="82" rx="10" fill="url(#${u}b)"/>
      <rect x="84" y="88" width="32" height="12" rx="3" fill="url(#${u}g)"/>
      <rect x="86" y="22" width="28" height="70" rx="12" fill="url(#${u}d)"/>
      ${shine(91, 30, 5, 56, u)}
      ${shine(91, 104, 5, 64, u)}
    </g>`,
  polish: (u) => `
    <rect x="86" y="30" width="28" height="62" rx="7" fill="url(#${u}d)"/>
    ${shine(91, 36, 5, 50, u)}
    <rect x="80" y="88" width="40" height="10" rx="3" fill="url(#${u}g)"/>
    <path d="M62 112 Q62 96 80 96 H120 Q138 96 138 112 V164 Q138 180 122 180 H78 Q62 180 62 164 Z" fill="url(#${u}w)" stroke="#fff" stroke-opacity=".5"/>
    <path d="M68 118 Q68 106 82 106 H118 Q132 106 132 118 V160 Q132 174 118 174 H82 Q68 174 68 160 Z" fill="url(#${u}l)"/>
    ${shine(74, 112, 7, 54, u)}`,
  dropper: (u) => `
    <ellipse cx="100" cy="36" rx="14" ry="20" fill="url(#${u}d)"/>
    <rect x="86" y="52" width="28" height="22" rx="4" fill="url(#${u}g)"/>
    <path d="M90 74 V84 Q60 90 60 120 V168 Q60 180 72 180 H128 Q140 180 140 168 V120 Q140 90 110 84 V74 Z" fill="url(#${u}w)" stroke="#fff" stroke-opacity=".5"/>
    <path d="M66 126 Q66 104 100 102 Q134 104 134 126 V166 Q134 174 126 174 H74 Q66 174 66 166 Z" fill="url(#${u}l)" opacity=".9"/>
    <rect x="97" y="70" width="6" height="88" rx="3" fill="#fff" opacity=".5"/>
    ${shine(70, 108, 7, 58, u)}`,
  bottle: (u) => `
    <rect x="84" y="22" width="32" height="26" rx="6" fill="url(#${u}d)"/>
    <path d="M86 48 H114 V58 Q140 66 140 92 V168 Q140 180 128 180 H72 Q60 180 60 168 V92 Q60 66 86 58 Z" fill="url(#${u}b)"/>
    <rect x="70" y="104" width="60" height="44" rx="8" fill="#fff" opacity=".85"/>
    <rect x="80" y="116" width="40" height="5" rx="2.5" fill="url(#${u}l)"/>
    <rect x="86" y="128" width="28" height="4" rx="2" fill="${'#c4b5fd'}" opacity=".7"/>
    ${shine(66, 72, 7, 96, u)}`,
  pump: (u) => `
    <path d="M100 18 H134 Q140 18 140 24 V28 H104 V40 H96 V24 Q96 18 100 18 Z" fill="url(#${u}g)"/>
    <rect x="94" y="38" width="12" height="20" fill="url(#${u}g)"/>
    <rect x="84" y="56" width="32" height="14" rx="4" fill="url(#${u}g)"/>
    <path d="M70 70 H130 Q144 70 144 86 V166 Q144 180 130 180 H70 Q56 180 56 166 V86 Q56 70 70 70 Z" fill="url(#${u}w)" stroke="#fff" stroke-opacity=".5"/>
    <path d="M64 100 H136 V164 Q136 174 126 174 H74 Q64 174 64 164 Z" fill="url(#${u}l)" opacity=".85"/>
    <rect x="76" y="112" width="48" height="30" rx="6" fill="#fff" opacity=".8"/>
    ${shine(62, 78, 7, 90, u)}`,
  tube: (u) => `
    <path d="M62 28 H138 L130 140 Q128 150 118 150 H82 Q72 150 70 140 Z" fill="url(#${u}b)"/>
    <rect x="60" y="22" width="80" height="10" rx="2" fill="url(#${u}b)"/>
    <path d="M62 26 H138" stroke="#fff" stroke-opacity=".5" stroke-dasharray="3 3"/>
    <rect x="80" y="148" width="40" height="32" rx="6" fill="url(#${u}g)"/>
    <rect x="82" y="66" width="36" height="46" rx="6" fill="#fff" opacity=".85"/>
    <rect x="89" y="78" width="22" height="5" rx="2.5" fill="url(#${u}l)"/>
    ${shine(72, 36, 6, 96, u)}`,
  perfume: (u) => `
    <polygon points="100,16 122,30 122,52 100,62 78,52 78,30" fill="url(#${u}d)" opacity=".95"/>
    <polygon points="100,16 122,30 100,40 78,30" fill="#fff" opacity=".3"/>
    <rect x="90" y="60" width="20" height="14" fill="url(#${u}g)"/>
    <path d="M62 80 H138 L150 106 V164 Q150 180 134 180 H66 Q50 180 50 164 V106 Z" fill="url(#${u}w)" stroke="#fff" stroke-opacity=".6"/>
    <path d="M62 102 H138 L142 112 V162 Q142 172 132 172 H68 Q58 172 58 162 V112 Z" fill="url(#${u}l)"/>
    <path d="M62 80 L50 106 M138 80 L150 106" stroke="#fff" stroke-opacity=".6"/>
    ${shine(64, 108, 8, 56, u)}`,
  jar: (u) => `
    <rect x="46" y="70" width="108" height="30" rx="8" fill="url(#${u}g)"/>
    <rect x="46" y="84" width="108" height="3" fill="#fff" opacity=".35"/>
    <path d="M50 100 H150 V164 Q150 180 134 180 H66 Q50 180 50 164 Z" fill="url(#${u}w)" stroke="#fff" stroke-opacity=".5"/>
    <path d="M56 112 H144 V162 Q144 174 132 174 H68 Q56 174 56 162 Z" fill="url(#${u}l)"/>
    <rect x="74" y="124" width="52" height="30" rx="6" fill="#fff" opacity=".8"/>
    ${shine(60, 106, 7, 60, u)}`,
  brush: (u) => `
    <g transform="rotate(20 100 100)">
      <rect x="92" y="70" width="16" height="112" rx="8" fill="url(#${u}b)"/>
      ${shine(95, 78, 4, 96, u)}
      <rect x="90" y="16" width="20" height="56" rx="8" fill="url(#${u}b)"/>
      ${Array.from({ length: 5 }, (_, i) => `<rect x="${110}" y="${20 + i * 9}" width="16" height="6" rx="3" fill="#f0fdfa"/>`).join('')}
    </g>`,
  razor: (u) => `
    <g transform="rotate(-16 100 100)">
      <rect x="92" y="70" width="16" height="112" rx="8" fill="url(#${u}b)"/>
      ${shine(95, 78, 4, 96, u)}
      <rect x="96" y="54" width="8" height="20" fill="url(#${u}g)"/>
      <rect x="58" y="28" width="84" height="28" rx="8" fill="url(#${u}d)"/>
      <rect x="64" y="36" width="72" height="3" fill="#e5e7eb"/>
      <rect x="64" y="43" width="72" height="3" fill="#e5e7eb"/>
    </g>`,
  pad: (u) => `
    <path d="M100 36 C150 36 160 70 150 100 C160 130 150 168 100 168 C50 168 40 130 50 100 C40 70 50 36 100 36 Z" fill="url(#${u}b)" opacity=".9"/>
    <path d="M100 50 C138 50 142 76 136 100 C142 124 138 154 100 154 C62 154 58 124 64 100 C58 76 62 50 100 50 Z" fill="#fff" opacity=".85"/>
    <path d="M100 74 C116 74 118 90 116 100 C118 112 116 130 100 130 C84 130 82 112 84 100 C82 90 84 74 100 74 Z" fill="url(#${u}l)" opacity=".35"/>`,
};

export function productSVG(shape, hue, uid) {
  const draw = SHAPES[shape] || SHAPES.bottle;
  return `<svg viewBox="0 0 200 200" role="img" aria-hidden="true">${defs(uid, hue)}${shadow}${draw(uid)}</svg>`;
}
