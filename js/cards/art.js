// رسم الورق SVG بالكود. الأرقام والإشارات بالزوايا عادية (فوق يسار وتحت يمين، متل الورق الحقيقي)
// والثيم بالصور والزخارف. صور الشب/البنت/الشيخ/الآص بتنبدّل بصورة من الجوال إذا انحطت.
import { portrait } from './characters.js';

export const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = (r) => RANK_LABEL[r] || String(r);

export const THEMES = {
  H: { key: 'jjk', name: 'جوجوتسو كايسن', bg: '#f4efff', bg2: '#e2d7ff', frame: '#3b1f73', a1: '#7a3ff0', a2: '#2fb3ff', dark: '#160b2e' },
  D: { key: 'bleach', name: 'بليتش', bg: '#f8f8fa', bg2: '#e3e4ec', frame: '#17171d', a1: '#ff6a13', a2: '#5cc8ff', dark: '#0b0b0b' },
  C: { key: 'aot', name: 'هجوم العمالقة', bg: '#f6eedb', bg2: '#e6d6b2', frame: '#3e4f30', a1: '#7d4f2a', a2: '#9aa6ae', a3: '#556b3e', dark: '#1f271a' },
  S: { key: 'naruto', name: 'ناروتو', bg: '#fff5e6', bg2: '#ffdfb5', frame: '#1d2944', a1: '#ff8a1e', a2: '#d8432f', a3: '#2e4a7d', dark: '#121a2c' },
};

const RED = '#c8102e';
const BLACK = '#15151a';
export const suitColor = (s) => (s === 'H' || s === 'D' ? RED : BLACK);

const circ = (cx, cy, r) => `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z`;
const PIP_PATH = {
  H: 'M0,40 C-8,32 -50,6 -50,-18 C-50,-40 -30,-50 -14,-44 C-6,-41 -2,-35 0,-30 C2,-35 6,-41 14,-44 C30,-50 50,-40 50,-18 C50,6 8,32 0,40 Z',
  D: 'M0,-48 L38,0 L0,48 L-38,0 Z',
  S: 'M0,-50 C6,-38 50,-16 50,8 C50,28 30,36 15,30 C9,28 5,24 3,19 C4,30 10,40 20,48 L-20,48 C-10,40 -4,30 -3,19 C-5,24 -9,28 -15,30 C-30,36 -50,28 -50,8 C-50,-16 -6,-38 0,-50 Z',
  C: circ(0, -24, 21) + circ(-24, 10, 21) + circ(24, 10, 21) + circ(0, 4, 12) + 'M-5,8 Q-4,34 -18,48 L18,48 Q4,34 5,8 Z',
};
export function pip(s, x, y, scale, rot = 0, fill = suitColor(s), extra = '') {
  return `<path d="${PIP_PATH[s]}" transform="translate(${x},${y}) rotate(${rot}) scale(${scale})" fill="${fill}" ${extra}/>`;
}
const shadowPip = (s, x, y, sc, rot) =>
  pip(s, x + 1.5, y + 2.2, sc, rot, '#000', 'opacity="0.16"') + pip(s, x, y, sc, rot, `url(#pg)`);

const SERIF = "Georgia,Cambria,'Times New Roman',serif";
const SANS = 'system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif';

// الزاوية: شارة بيضاء فيها الرقم والإشارة (فوق يسار + تحت يمين مقلوبة)
function corners(card, t) {
  const lab = rankLabel(card.r);
  const col = suitColor(card.s);
  const fs = lab === '10' ? 33 : 40;
  const ls = lab === '10' ? -3 : 0;
  const one = `<rect x="5" y="5" width="46" height="84" rx="12" fill="#fffdf8" stroke="${t.frame}" stroke-opacity="0.35" stroke-width="1.5"/>` +
    `<text x="28" y="46" font-family="${SERIF}" font-size="${fs}" font-weight="700" text-anchor="middle" letter-spacing="${ls}" fill="${col}">${lab}</text>${pip(card.s, 28, 70, 0.25)}`;
  return one + `<g transform="rotate(180 125 175)">${one}</g>`;
}

// ───── زخارف ─────
const flame = (x, y, s, c, o = 1) =>
  `<path d="M0,0 C-16,-14 -8,-34 -10,-58 C6,-44 20,-30 15,-10 C21,-18 22,-28 19,-36 C32,-18 26,-2 10,5 Z" transform="translate(${x},${y}) scale(${s})" fill="${c}" opacity="${o}"/>`;
const talisman = (x, y, rot, o = 1) =>
  `<g transform="translate(${x},${y}) rotate(${rot})" opacity="${o}"><rect x="-9" y="-30" width="18" height="60" rx="2" fill="#f4e4b8" stroke="#6b4b1a" stroke-width="1.5"/><path d="M-4,-22 L4,-15 L-4,-8 L4,-1 L-4,6 M0,12 L0,24" stroke="#c0182c" stroke-width="2.6" fill="none" stroke-linecap="round"/></g>`;
const crescent = (x, y, r, c, o = 1) =>
  `<path d="M${x},${y - r} A${r},${r} 0 1,0 ${x},${y + r} A${r * 1.25},${r * 1.25} 0 0,1 ${x},${y - r} Z" fill="${c}" opacity="${o}"/>`;
const butterfly = (x, y, s, c, o = 1) =>
  `<g transform="translate(${x},${y}) scale(${s})" opacity="${o}"><path d="M0,0 C-18,-30 -46,-22 -36,-2 C-46,14 -20,24 0,4 C20,24 46,14 36,-2 C46,-22 18,-30 0,0 Z" fill="${c}"/><path d="M0,-6 L0,10" stroke="${c}" stroke-width="3"/></g>`;
const katana = (x, y, rot, len, o = 1) =>
  `<g transform="translate(${x},${y}) rotate(${rot})" opacity="${o}"><path d="M0,-3.5 L${len - 22},-4 Q${len - 4},-3 ${len},2 L0,3.5 Z" fill="#e9eef2" stroke="#111" stroke-width="1.5"/><rect x="-5" y="-10" width="9" height="20" rx="2" fill="#c9a227" stroke="#111"/><rect x="-52" y="-4.5" width="47" height="9" rx="3" fill="#111"/><path d="M-48,-4 L-42,4 L-36,-4 L-30,4 L-24,-4 L-18,4 L-12,-4" stroke="#ff6a13" stroke-width="1.6" fill="none"/></g>`;
const shuriken = (x, y, r, c, hole, o = 1) => {
  let d = '';
  for (let i = 0; i < 8; i++) {
    const a = (Math.PI / 4) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.28;
    d += `${i ? 'L' : 'M'}${(x + Math.cos(a) * rr).toFixed(1)},${(y + Math.sin(a) * rr).toFixed(1)}`;
  }
  return `<g opacity="${o}"><path d="${d}Z" fill="${c}"/><circle cx="${x}" cy="${y}" r="${r * 0.12}" fill="${hole}"/></g>`;
};
const kunai = (x, y, rot, s, c, o = 1) =>
  `<g transform="translate(${x},${y}) rotate(${rot}) scale(${s})" opacity="${o}"><path d="M0,-40 L9,-8 L0,0 L-9,-8 Z" fill="${c}"/><rect x="-2.5" y="0" width="5" height="22" fill="${c}"/><circle cx="0" cy="28" r="6" fill="none" stroke="${c}" stroke-width="3"/></g>`;
const bricks = (y0, y1, c, o) => {
  let s = '';
  for (let y = y0, row = 0; y < y1; y += 14, row++) {
    for (let x = 12 - (row % 2) * 15; x < 238; x += 30) s += `<rect x="${x + 1}" y="${y + 1}" width="28" height="12" rx="1.5" fill="${c}"/>`;
  }
  return `<g opacity="${o}">${s}</g>`;
};
const blade = (x, y, rot, len, o = 1) =>
  `<g transform="translate(${x},${y}) rotate(${rot})" opacity="${o}"><path d="M0,-4 L${len},-6 L${len + 8},0 L0,4 Z" fill="#cfd6db" stroke="#3b4248" stroke-width="1.2"/>${[0.25, 0.5, 0.75].map((f) => `<path d="M${len * f},-5 L${len * f - 6},5" stroke="#3b4248" stroke-width="1"/>`).join('')}<rect x="-26" y="-6" width="26" height="12" rx="3" fill="#3b4248"/></g>`;
const steam = (x, y, s, o) =>
  `<g opacity="${o}" fill="#fff">${[[0, 0, 14], [16, -8, 12], [30, 2, 15], [12, 10, 11]].map(([a, b, r]) => `<circle cx="${x + a * s}" cy="${y + b * s}" r="${r * s}"/>`).join('')}</g>`;
const scrollRoll = (x, y, w, c, o = 1) =>
  `<g opacity="${o}"><rect x="${x}" y="${y - 9}" width="${w}" height="18" fill="#f6e2b5" stroke="${c}" stroke-width="1.5"/><rect x="${x - 6}" y="${y - 12}" width="8" height="24" rx="3" fill="${c}"/><rect x="${x + w - 2}" y="${y - 12}" width="8" height="24" rx="3" fill="${c}"/></g>`;

// علامة مائية كبيرة بنص الورقة الرقمية + زخرفة بالزاويتين الفاضيين (فوق يمين وتحت يسار)
function numberDecor(s, t) {
  switch (s) {
    case 'H':
      return `<g opacity="0.1">${flame(105, 230, 2.2, t.a1)}${flame(145, 236, 1.9, t.a2)}</g>` +
        talisman(212, 44, 14, 0.7) + talisman(38, 306, 14, 0.7);
    case 'D':
      return crescent(125, 175, 96, t.dark, 0.07) + crescent(214, 40, 16, t.dark, 0.55) + butterfly(38, 310, 0.42, t.dark, 0.55);
    case 'C':
      return `<g opacity="0.1">${blade(52, 260, -55, 150)}${blade(198, 260, -125, 150)}</g>` + bricks(300, 338, t.a1, 0.18) + steam(196, 34, 0.7, 0.9);
    case 'S':
      return shuriken(125, 175, 98, t.a1, t.bg, 0.08) + shuriken(212, 38, 15, t.frame, t.bg, 0.55) + kunai(38, 312, -30, 0.55, t.frame, 0.6);
  }
  return '';
}

const PIP_POS = {
  2: [[125, 72], [125, 278]],
  3: [[125, 72], [125, 175], [125, 278]],
  4: [[82, 72], [168, 72], [82, 278], [168, 278]],
  5: [[82, 72], [168, 72], [125, 175], [82, 278], [168, 278]],
  6: [[82, 72], [168, 72], [82, 175], [168, 175], [82, 278], [168, 278]],
  7: [[82, 72], [168, 72], [125, 122], [82, 175], [168, 175], [82, 278], [168, 278]],
  8: [[82, 72], [168, 72], [125, 122], [82, 175], [168, 175], [125, 228], [82, 278], [168, 278]],
  9: [[82, 72], [168, 72], [82, 140], [168, 140], [125, 175], [82, 210], [168, 210], [82, 278], [168, 278]],
  10: [[82, 72], [168, 72], [125, 106], [82, 140], [168, 140], [82, 210], [168, 210], [125, 244], [82, 278], [168, 278]],
};

const panel = (t) => `<rect x="12" y="12" width="226" height="326" rx="11" fill="url(#bg)"/>`;

function aceBody(card, t) {
  let emblem = '';
  switch (card.s) {
    case 'H':
      emblem = [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a} 125 175)">${flame(125, 104, 0.95, a % 120 ? t.a2 : t.a1, 0.85)}</g>`).join('') +
        talisman(206, 50, 14) + talisman(44, 300, 14) + `<circle cx="125" cy="175" r="54" fill="${t.dark}"/>`;
      break;
    case 'D':
      emblem = crescent(125, 175, 100, t.dark, 0.92) + katana(64, 306, -58, 240) + butterfly(206, 52, 0.55, t.dark) + butterfly(44, 300, 0.4, t.dark, 0.7);
      break;
    case 'C':
      emblem = `<circle cx="125" cy="175" r="74" fill="none" stroke="${t.a1}" stroke-width="10" stroke-dasharray="22 4" opacity="0.6"/><circle cx="125" cy="175" r="58" fill="${t.a3}" opacity="0.25"/>` +
        blade(54, 266, -55, 150, 0.95) + blade(196, 266, -125, 150, 0.95) + bricks(302, 338, t.a1, 0.3) + steam(190, 40, 0.8, 0.9);
      break;
    case 'S':
      emblem = shuriken(125, 175, 100, t.a1, t.bg, 0.95) + `<circle cx="125" cy="175" r="50" fill="${t.bg}"/>` + scrollRoll(40, 316, 140, t.frame) + kunai(208, 50, 35, 0.7, t.frame);
      break;
  }
  const fill = card.s === 'H' ? '#ff4d7d' : card.s === 'D' ? RED : BLACK;
  return emblem + pip(card.s, 125, 175, card.s === 'D' ? 0.82 : 0.74, 0, fill, `stroke="${card.s === 'D' ? '#fff' : t.bg}" stroke-width="3"`);
}

// خلفيات صور الشب/البنت/الشيخ المرسومة
function figureBack(s, t) {
  switch (s) {
    case 'H':
      return `<rect x="12" y="12" width="226" height="326" fill="url(#fig)"/>` + flame(50, 338, 1.7, t.a1, 0.8) + flame(125, 338, 2.1, t.a2, 0.55) +
        flame(200, 338, 1.7, t.a1, 0.8) + talisman(212, 48, 14) + talisman(40, 120, -10, 0.8);
    case 'D':
      return `<rect x="12" y="12" width="226" height="326" fill="url(#fig)"/>` + crescent(125, 128, 92, '#111', 0.95) + butterfly(206, 50, 0.45, '#111') + butterfly(40, 250, 0.34, '#111', 0.7);
    case 'C':
      return `<rect x="12" y="12" width="226" height="326" fill="url(#fig)"/><circle cx="192" cy="58" r="22" fill="#fff2cf" opacity="0.9"/>` +
        bricks(150, 338, t.a1, 0.65) + steam(24, 140, 1, 0.75) + steam(170, 150, 0.8, 0.75);
    case 'S':
      return `<rect x="12" y="12" width="226" height="326" fill="url(#fig)"/><circle cx="125" cy="150" r="80" fill="${t.a1}"/>` +
        shuriken(206, 46, 16, '#fff', t.a3, 0.9) + kunai(40, 110, -30, 0.55, '#fff', 0.8);
  }
  return '';
}

const FIG_GRAD = {
  H: ['#2b1654', '#120a2a'],
  D: ['#f2f2f6', '#cfd0da'],
  C: ['#f6d79c', '#d99a55'],
  S: ['#2e4a7d', '#16264a'],
};

function defs(card, t) {
  const g = FIG_GRAD[card.s];
  return `<defs>
<linearGradient id="paper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fffefb"/><stop offset="1" stop-color="#f1ece1"/></linearGradient>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg}"/><stop offset="1" stop-color="${t.bg2}"/></linearGradient>
<linearGradient id="fig" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g[0]}"/><stop offset="1" stop-color="${g[1]}"/></linearGradient>
<linearGradient id="pg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${card.s === 'H' || card.s === 'D' ? '#e0263f' : '#2a2a33'}"/><stop offset="1" stop-color="${suitColor(card.s)}"/></linearGradient>
<linearGradient id="shade" x1="0" y1="0" x2="0" y2="1"><stop offset="0.55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.55"/></linearGradient>
<clipPath id="p"><rect x="12" y="12" width="226" height="326" rx="11"/></clipPath></defs>`;
}

// photo: dataURL لصورة من الجوال (اختياري) للشب/البنت/الشيخ/الآص
export function cardSVG(card, photo = null) {
  const t = THEMES[card.s];
  let body;
  if (photo) {
    body = `<rect x="12" y="12" width="226" height="326" fill="${t.dark}"/><image href="${photo}" x="12" y="12" width="226" height="326" preserveAspectRatio="xMidYMid slice"/>` +
      `<rect x="12" y="12" width="226" height="326" fill="url(#shade)"/>`;
  } else if (card.r <= 10) {
    body = panel(t) + numberDecor(card.s, t) + PIP_POS[card.r].map(([x, y]) => shadowPip(card.s, x, y, 0.4, y > 180 ? 180 : 0)).join('');
  } else if (card.r === 14) {
    body = panel(t) + aceBody(card, t);
  } else {
    body = figureBack(card.s, t) + portrait(card);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">${defs(card, t)}` +
    `<rect x="1.5" y="1.5" width="247" height="347" rx="17" fill="url(#paper)" stroke="#cfc6b4" stroke-width="2"/>` +
    `<g clip-path="url(#p)">${body}</g>` +
    `<rect x="12" y="12" width="226" height="326" rx="11" fill="none" stroke="${t.frame}" stroke-width="2.5"/>` +
    `<rect x="17" y="17" width="216" height="316" rx="8" fill="none" stroke="#c9a45c" stroke-width="1" opacity="0.7"/>` +
    corners(card, t) + `</svg>`;
}

export function backSVG() {
  let lattice = '';
  for (let y = 26; y < 330; y += 24) {
    for (let x = 26 + ((y - 26) / 24 % 2) * 12; x < 228; x += 24) lattice += `M${x},${y - 7} L${x + 7},${y} L${x},${y + 7} L${x - 7},${y} Z `;
  }
  const sym = ['H', 'D', 'C', 'S'].map((s, i) => pip(s, 125 + [0, 30, 0, -30][i], 175 + [-30, 0, 30, 0][i], 0.24, 0, THEMES[s].a1)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350"><defs>
<radialGradient id="b" cx="0.5" cy="0.5" r="0.75"><stop offset="0" stop-color="#1f3a5e"/><stop offset="1" stop-color="#0d1a2e"/></radialGradient></defs>
<rect x="1.5" y="1.5" width="247" height="347" rx="17" fill="#f4efe4" stroke="#cfc6b4" stroke-width="2"/>
<rect x="10" y="10" width="230" height="330" rx="11" fill="url(#b)"/>
<path d="${lattice}" fill="none" stroke="#c9a45c" stroke-opacity="0.28" stroke-width="1.2"/>
<rect x="18" y="18" width="214" height="314" rx="8" fill="none" stroke="#c9a45c" stroke-width="1.5"/>
<circle cx="125" cy="175" r="60" fill="#0d1a2e" stroke="#c9a45c" stroke-width="2.5"/><circle cx="125" cy="175" r="52" fill="none" stroke="#c9a45c" stroke-opacity="0.5" stroke-width="1"/>${sym}</svg>`;
}

// ───── كاش الصور (Blob URLs، أسرع من data: الطويلة) ─────
const cache = new Map();
let photos = {};
const PHOTO_IDS = /^[HDCS](11|12|13|14)$/;
export const photoId = (c) => c.s + c.r;
export const canHavePhoto = (c) => !!c && c.r >= 11;

export function setPhotos(map) {
  const old = photos;
  photos = { ...map };
  for (const k of new Set([...Object.keys(old), ...Object.keys(photos)])) {
    if (old[k] !== photos[k] && cache.has(k)) {
      URL.revokeObjectURL(cache.get(k));
      cache.delete(k);
    }
  }
}

export function cardURL(card) {
  const k = card ? card.s + card.r : 'back';
  let u = cache.get(k);
  if (!u) {
    const p = card && PHOTO_IDS.test(k) ? photos[k] : null;
    const svg = card ? cardSVG(card, p) : backSVG();
    u = typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL
      ? URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    cache.set(k, u);
  }
  return u;
}

// تجهيز كل الصور مسبقًا وقت الفراغ عشان ما يصير تقطيع أول ما تنعرض
export function preloadAll() {
  const cards = [null];
  for (const s of ['S', 'H', 'C', 'D']) for (let r = 2; r <= 14; r++) cards.push({ s, r });
  return Promise.all(cards.map((c) => {
    const im = new Image();
    im.src = cardURL(c);
    return im.decode ? im.decode().catch(() => {}) : Promise.resolve();
  }));
}
