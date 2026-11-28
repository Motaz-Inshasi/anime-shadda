// رسم الورق SVG أصلي بالكود. الأرقام والإشارات بالزوايا عادية تمامًا (مقروءة)،
// والثيم (ألوان، زخارف، صور الشب/البنت/الشيخ والآص) بروح كل أنمي — استلهام بس،
// بدون وجوه شخصيات ولا شعارات رسمية.

import { portrait } from './characters.js';

export const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = (r) => RANK_LABEL[r] || String(r);

export const THEMES = {
  H: { key: 'jjk', name: 'جوجوتسو كايسن', bg: '#efe9ff', frame: '#2b1654', a1: '#7a3ff0', a2: '#2fb3ff', a3: '#e0245e', dark: '#160b2e' },
  D: { key: 'bleach', name: 'بليتش', bg: '#f4f4f4', frame: '#121212', a1: '#ff6a13', a2: '#5cc8ff', a3: '#ffffff', dark: '#0b0b0b' },
  C: { key: 'aot', name: 'هجوم العمالقة', bg: '#f1e7d0', frame: '#36452c', a1: '#7d4f2a', a2: '#9aa6ae', a3: '#5b7046', dark: '#1f271a' },
  S: { key: 'naruto', name: 'ناروتو', bg: '#fff1de', frame: '#1d2944', a1: '#ff8a1e', a2: '#d8432f', a3: '#2e4a7d', dark: '#121a2c' },
};

const RED = '#c8102e';
const BLACK = '#111111';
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

const FONT = 'system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif';

function corners(card) {
  const lab = rankLabel(card.r);
  const col = suitColor(card.s);
  const ls = lab === '10' ? -5 : 0;
  const one = `<text x="0" y="0" font-family="${FONT}" font-size="40" font-weight="800" text-anchor="middle" letter-spacing="${ls}" fill="${col}">${lab}</text>${pip(card.s, 0, 28, 0.27)}`;
  const at = (x, y, rot) => `<g transform="rotate(${rot} 125 175) translate(${x},${y})">${one}</g>`;
  return at(25, 46, 0) + at(225, 46, 0) + at(25, 46, 180) + at(225, 46, 180);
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
    for (let x = 50 - (row % 2) * 15; x < 200; x += 30) s += `<rect x="${x + 1}" y="${y + 1}" width="28" height="12" rx="1.5" fill="${c}"/>`;
  }
  return `<g opacity="${o}">${s}</g>`;
};
const blade = (x, y, rot, len, o = 1) =>
  `<g transform="translate(${x},${y}) rotate(${rot})" opacity="${o}"><path d="M0,-4 L${len},-6 L${len + 8},0 L0,4 Z" fill="#cfd6db" stroke="#3b4248" stroke-width="1.2"/>${[0.25, 0.5, 0.75].map((f) => `<path d="M${len * f},-5 L${len * f - 6},5" stroke="#3b4248" stroke-width="1"/>`).join('')}<rect x="-26" y="-6" width="26" height="12" rx="3" fill="#3b4248"/></g>`;
const steam = (x, y, s, o) =>
  `<g opacity="${o}" fill="#fff">${[[0, 0, 14], [16, -8, 12], [30, 2, 15], [12, 10, 11]].map(([a, b, r]) => `<circle cx="${x + a * s}" cy="${y + b * s}" r="${r * s}"/>`).join('')}</g>`;
const scrollRoll = (x, y, w, c, o = 1) =>
  `<g opacity="${o}"><rect x="${x}" y="${y - 9}" width="${w}" height="18" fill="#f6e2b5" stroke="${c}" stroke-width="1.5"/><rect x="${x - 6}" y="${y - 12}" width="8" height="24" rx="3" fill="${c}"/><rect x="${x + w - 2}" y="${y - 12}" width="8" height="24" rx="3" fill="${c}"/></g>`;

// خلفية الإطار للأوراق الرقمية: زخرفة خفيفة ما بتغطي على الإشارات.
function numberDecor(s, t) {
  switch (s) {
    case 'H':
      return flame(70, 334, 0.9, t.a1, 0.18) + flame(125, 336, 1.1, t.a2, 0.14) + flame(180, 334, 0.9, t.a1, 0.18) +
        talisman(186, 46, 12, 0.55) + talisman(64, 304, -12, 0.55);
    case 'D':
      return `<path d="M50,300 L200,120 L200,138 L50,318 Z" fill="#111" opacity="0.06"/><path d="M50,210 L200,30 L200,44 L50,224 Z" fill="${t.a1}" opacity="0.08"/>` +
        crescent(178, 52, 18, t.dark, 0.5) + butterfly(70, 304, 0.4, t.dark, 0.5);
    case 'C':
      return bricks(296, 334, t.a1, 0.16) + steam(140, 300, 0.9, 0.6) + blade(60, 44, 18, 34, 0.5);
    case 'S':
      return `<path d="M50,330 Q125,280 200,330" stroke="${t.a1}" stroke-width="10" fill="none" opacity="0.15"/>` +
        shuriken(182, 40, 15, t.frame, t.bg, 0.5) + kunai(68, 306, -25, 0.55, t.frame, 0.5);
  }
  return '';
}

const PIP_POS = {
  2: [[125, 72], [125, 278]],
  3: [[125, 72], [125, 175], [125, 278]],
  4: [[84, 72], [166, 72], [84, 278], [166, 278]],
  5: [[84, 72], [166, 72], [125, 175], [84, 278], [166, 278]],
  6: [[84, 72], [166, 72], [84, 175], [166, 175], [84, 278], [166, 278]],
  7: [[84, 72], [166, 72], [125, 122], [84, 175], [166, 175], [84, 278], [166, 278]],
  8: [[84, 72], [166, 72], [125, 122], [84, 175], [166, 175], [125, 228], [84, 278], [166, 278]],
  9: [[84, 72], [166, 72], [84, 140], [166, 140], [125, 175], [84, 210], [166, 210], [84, 278], [166, 278]],
  10: [[84, 72], [166, 72], [125, 106], [84, 140], [166, 140], [84, 210], [166, 210], [125, 244], [84, 278], [166, 278]],
};

function numberBody(card, t) {
  const pips = PIP_POS[card.r]
    .map(([x, y]) => pip(card.s, x, y, 0.4, y > 180 ? 180 : 0, suitColor(card.s), `stroke="${t.frame}" stroke-width="2.5" stroke-opacity="0.35"`))
    .join('');
  return numberDecor(card.s, t) + pips;
}

// ───── الآص ─────
function aceBody(card, t) {
  let emblem = '';
  switch (card.s) {
    case 'H':
      emblem = [0, 60, 120, 180, 240, 300].map((a) => `<g transform="rotate(${a} 125 175)">${flame(125, 108, 0.9, a % 120 ? t.a2 : t.a1, 0.85)}</g>`).join('') +
        talisman(72, 82, -18) + talisman(178, 268, -18) + `<circle cx="125" cy="175" r="52" fill="${t.dark}"/>`;
      break;
    case 'D':
      emblem = crescent(125, 175, 92, t.dark, 0.92) + katana(70, 300, -60, 230) + butterfly(170, 70, 0.6, t.dark) + butterfly(78, 92, 0.38, t.dark, 0.7);
      break;
    case 'C':
      emblem = `<circle cx="125" cy="175" r="70" fill="none" stroke="${t.a1}" stroke-width="10" stroke-dasharray="22 4" opacity="0.6"/><circle cx="125" cy="175" r="56" fill="${t.a3}" opacity="0.25"/>` +
        blade(60, 260, -55, 140, 0.95) + blade(190, 260, -125, 140, 0.95) + bricks(300, 334, t.a1, 0.3) + steam(70, 64, 1, 0.8) + steam(150, 78, 0.7, 0.8);
      break;
    case 'S':
      emblem = shuriken(125, 175, 92, t.a1, t.bg, 0.95) + `<circle cx="125" cy="175" r="48" fill="${t.bg}"/>` + scrollRoll(72, 316, 106, t.frame) + kunai(70, 66, -35, 0.7, t.frame) + kunai(180, 66, 35, 0.7, t.frame);
      break;
  }
  const fill = card.s === 'H' ? '#ff4d7d' : suitColor(card.s);
  return emblem + pip(card.s, 125, 175, card.s === 'D' ? 0.8 : 0.72, 0, fill, `stroke="${card.s === 'D' ? '#fff' : t.bg}" stroke-width="3"`);
}

// ───── صور الشب والبنت والشيخ: خلفية الثيم + الشخصية ─────
function figure(r, t, s) {
  const backs = {
    H: `<rect x="50" y="16" width="150" height="318" fill="${t.frame}"/>` + flame(70, 334, 1.6, t.a1, 0.8) + flame(125, 334, 2, t.a2, 0.6) +
      flame(180, 334, 1.6, t.a1, 0.8) + talisman(66, 58, -15) + talisman(184, 84, 14),
    D: `<rect x="50" y="16" width="150" height="318" fill="#e4e4ea"/>` + crescent(125, 120, 86, '#111', 0.95) + butterfly(70, 52, 0.42, '#111') + butterfly(184, 250, 0.32, '#111', 0.7),
    C: `<rect x="50" y="16" width="150" height="318" fill="#e8b877"/><rect x="50" y="16" width="150" height="110" fill="#f2cf93"/><circle cx="170" cy="56" r="20" fill="#fff2cf" opacity="0.9"/>` +
      bricks(150, 334, t.a1, 0.7) + steam(56, 140, 1, 0.75) + steam(160, 150, 0.8, 0.75),
    S: `<rect x="50" y="16" width="150" height="318" fill="${t.a3}"/><circle cx="125" cy="150" r="72" fill="${t.a1}"/>` +
      shuriken(68, 46, 16, '#fff', t.a3, 0.9) + kunai(184, 52, 30, 0.55, '#fff', 0.9),
  };
  return backs[s] + portrait({ s, r });
}

function frameEdge(t, s) {
  // إطار خارجي بروح كل ثيم
  const corner = {
    H: (x, y, sx, sy) => `<path d="M${x},${y + sy * 22} L${x},${y} L${x + sx * 22},${y}" stroke="${t.a1}" stroke-width="4" fill="none"/>`,
    D: (x, y, sx, sy) => `<path d="M${x},${y} L${x + sx * 18},${y} L${x},${y + sy * 18} Z" fill="${t.a1}"/>`,
    C: (x, y, sx, sy) => `<circle cx="${x + sx * 6}" cy="${y + sy * 6}" r="4" fill="${t.a1}"/>`,
    S: (x, y, sx, sy) => `<path d="M${x},${y + sy * 16} L${x},${y} L${x + sx * 16},${y}" stroke="${t.a1}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
  }[s];
  return `<rect x="50" y="16" width="150" height="318" rx="8" fill="none" stroke="${t.frame}" stroke-width="3"/>` +
    corner(53, 19, 1, 1) + corner(197, 19, -1, 1) + corner(53, 331, 1, -1) + corner(197, 331, -1, -1);
}

export function cardSVG(card) {
  const t = THEMES[card.s];
  let body;
  if (card.r <= 10) body = `<rect x="50" y="16" width="150" height="318" rx="8" fill="${t.bg}"/>` + numberBody(card, t);
  else if (card.r === 14) body = `<rect x="50" y="16" width="150" height="318" rx="8" fill="${t.bg}"/>` + aceBody(card, t);
  else body = figure(card.r, t, card.s);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350"><defs><clipPath id="f"><rect x="50" y="16" width="150" height="318" rx="8"/></clipPath></defs>` +
    `<rect x="1.5" y="1.5" width="247" height="347" rx="18" fill="#fff" stroke="#b9b9c3" stroke-width="3"/>` +
    `<g clip-path="url(#f)">${body}</g>${frameEdge(t, card.s)}${corners(card)}</svg>`;
}

export function backSVG() {
  let lattice = '';
  for (let y = 20; y < 340; y += 28) for (let x = 20 + ((y / 28) % 2) * 14; x < 240; x += 28) lattice += `<path d="M${x},${y - 9} L${x + 9},${y} L${x},${y + 9} L${x - 9},${y} Z" fill="#2c3a66"/>`;
  const sym = ['H', 'D', 'C', 'S'].map((s, i) => pip(s, 125 + [0, 34, 0, -34][i], 175 + [-34, 0, 34, 0][i], 0.26, 0, THEMES[s].a1)).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350"><rect x="1.5" y="1.5" width="247" height="347" rx="18" fill="#141c38" stroke="#b9b9c3" stroke-width="3"/>` +
    `<rect x="14" y="14" width="222" height="322" rx="10" fill="#18224a" stroke="#ff8a1e" stroke-width="2"/>${lattice}` +
    `<circle cx="125" cy="175" r="62" fill="#141c38" stroke="#ff8a1e" stroke-width="3"/>${sym}</svg>`;
}

const cache = new Map();
export function cardURL(card) {
  const k = card ? card.s + card.r : 'back';
  let u = cache.get(k);
  if (!u) {
    u = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(card ? cardSVG(card) : backSVG());
    cache.set(k, u);
  }
  return u;
}
