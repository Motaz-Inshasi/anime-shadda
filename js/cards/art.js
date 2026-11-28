// رسم ورق الشدّة العادي SVG بالكود: الرقم والإشارة بالزوايا (فوق يسار وتحت يمين)،
// الإشارات بالنص للأرقام، حرف كبير للشب والبنت والشيخ، وإشارة كبيرة للآص.

export const RANK_LABEL = { 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };
export const rankLabel = (r) => RANK_LABEL[r] || String(r);
export const SUIT_TITLE = { S: 'بستوني', H: 'كبة', C: 'سباتي', D: 'ديناري' };

const RED = '#c62828';
const BLACK = '#1b1b1f';
export const suitColor = (s) => (s === 'H' || s === 'D' ? RED : BLACK);

const circ = (cx, cy, r) => `M${cx - r},${cy} a${r},${r} 0 1,0 ${2 * r},0 a${r},${r} 0 1,0 ${-2 * r},0 Z`;
const PIP_PATH = {
  H: 'M0,40 C-8,32 -50,6 -50,-18 C-50,-40 -30,-50 -14,-44 C-6,-41 -2,-35 0,-30 C2,-35 6,-41 14,-44 C30,-50 50,-40 50,-18 C50,6 8,32 0,40 Z',
  D: 'M0,-48 L38,0 L0,48 L-38,0 Z',
  S: 'M0,-50 C6,-38 50,-16 50,8 C50,28 30,36 15,30 C9,28 5,24 3,19 C4,30 10,40 20,48 L-20,48 C-10,40 -4,30 -3,19 C-5,24 -9,28 -15,30 C-30,36 -50,28 -50,8 C-50,-16 -6,-38 0,-50 Z',
  C: circ(0, -24, 21) + circ(-24, 10, 21) + circ(24, 10, 21) + circ(0, 4, 12) + 'M-5,8 Q-4,34 -18,48 L18,48 Q4,34 5,8 Z',
};
export function pip(s, x, y, scale, rot = 0, fill = suitColor(s)) {
  return `<path d="${PIP_PATH[s]}" transform="translate(${x},${y}) rotate(${rot}) scale(${scale})" fill="${fill}"/>`;
}

const SANS = "system-ui,-apple-system,'Segoe UI',Roboto,Arial,sans-serif";
const SERIF = "Georgia,Cambria,'Times New Roman',serif";

// الزاوية: رقم كبير وإشارة تحته — بتبين حتى لو الورقة نصها مغطّى
function corners(card) {
  const lab = rankLabel(card.r);
  const col = suitColor(card.s);
  const ten = lab === '10';
  const one = `<text x="30" y="${ten ? 54 : 58}" font-family="${SANS}" font-size="${ten ? 42 : 52}" font-weight="800" text-anchor="middle" letter-spacing="${ten ? -4 : 0}" fill="${col}">${lab}</text>${pip(card.s, 30, 88, 0.3)}`;
  return one + `<g transform="rotate(180 125 175)">${one}</g>`;
}

const PIP_POS = {
  2: [[125, 80], [125, 270]],
  3: [[125, 80], [125, 175], [125, 270]],
  4: [[88, 80], [162, 80], [88, 270], [162, 270]],
  5: [[88, 80], [162, 80], [125, 175], [88, 270], [162, 270]],
  6: [[88, 80], [162, 80], [88, 175], [162, 175], [88, 270], [162, 270]],
  7: [[88, 80], [162, 80], [125, 128], [88, 175], [162, 175], [88, 270], [162, 270]],
  8: [[88, 80], [162, 80], [125, 128], [88, 175], [162, 175], [125, 222], [88, 270], [162, 270]],
  9: [[88, 80], [162, 80], [88, 143], [162, 143], [125, 175], [88, 207], [162, 207], [88, 270], [162, 270]],
  10: [[88, 80], [162, 80], [125, 112], [88, 143], [162, 143], [88, 207], [162, 207], [125, 238], [88, 270], [162, 270]],
};

// تاج بسيط للشيخ، تاج صغير للبنت، ونجمة للشب
const EMBLEM = {
  13: 'M-30,12 L-34,-18 L-16,-2 L0,-24 L16,-2 L34,-18 L30,12 Z',
  12: 'M-24,10 L-26,-10 L-12,0 L0,-16 L12,0 L26,-10 L24,10 Z',
  11: 'M0,-16 L5,-5 L17,-5 L7,2 L11,14 L0,7 L-11,14 L-7,2 L-17,-5 L-5,-5 Z',
};

function faceBody(card) {
  const col = suitColor(card.s);
  const tint = col === RED ? '#fdf0ee' : '#eff1f5';
  const lab = rankLabel(card.r);
  return `<rect x="62" y="40" width="126" height="270" rx="10" fill="${tint}" stroke="${col}" stroke-opacity="0.55" stroke-width="2"/>` +
    `<path d="${EMBLEM[card.r]}" transform="translate(125,92)" fill="#d4a63a" stroke="${col}" stroke-width="1.5" stroke-linejoin="round"/>` +
    `<text x="125" y="208" font-family="${SERIF}" font-size="108" font-weight="700" text-anchor="middle" fill="${col}">${lab}</text>` +
    pip(card.s, 125, 262, 0.42);
}

export function cardSVG(card) {
  let body;
  if (card.r <= 10) body = PIP_POS[card.r].map(([x, y]) => pip(card.s, x, y, 0.42, y > 180 ? 180 : 0)).join('');
  else if (card.r === 14) body = pip(card.s, 125, 178, card.s === 'D' ? 1.05 : 0.95);
  else body = faceBody(card);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">` +
    `<rect x="1.5" y="1.5" width="247" height="347" rx="18" fill="#fffdf9" stroke="#c9c4ba" stroke-width="2.5"/>` +
    body + corners(card) + `</svg>`;
}

export function backSVG() {
  let lattice = '';
  for (let y = 30; y < 326; y += 22) {
    for (let x = 30 + ((y - 30) / 22 % 2) * 11; x < 224; x += 22) lattice += `M${x},${y - 7} L${x + 7},${y} L${x},${y + 7} L${x - 7},${y} Z `;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 250 350">` +
    `<rect x="1.5" y="1.5" width="247" height="347" rx="18" fill="#fffdf9" stroke="#c9c4ba" stroke-width="2.5"/>` +
    `<rect x="14" y="14" width="222" height="322" rx="10" fill="#2b4a72"/>` +
    `<path d="${lattice}" fill="#3a5f8e"/>` +
    `<rect x="22" y="22" width="206" height="306" rx="7" fill="none" stroke="#dfe7f1" stroke-opacity="0.7" stroke-width="2"/></svg>`;
}

// ───── كاش الصور (Blob URLs) ─────
const cache = new Map();
export function cardURL(card) {
  const k = card ? card.s + card.r : 'back';
  let u = cache.get(k);
  if (!u) {
    const svg = card ? cardSVG(card) : backSVG();
    u = typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL
      ? URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }))
      : 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    cache.set(k, u);
  }
  return u;
}

// تجهيز كل الصور مسبقًا وقت الفراغ عشان ما يصير تقطيع
export function preloadAll() {
  const cards = [null];
  for (const s of ['S', 'H', 'C', 'D']) for (let r = 2; r <= 14; r++) cards.push({ s, r });
  return Promise.all(cards.map((c) => {
    const im = new Image();
    im.src = cardURL(c);
    return im.decode ? im.decode().catch(() => {}) : Promise.resolve();
  }));
}
