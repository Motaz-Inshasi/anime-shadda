// صور الشب/البنت/الشيخ الافتراضية: شخصيات أصلية مرسومة بالكود بروح أسلوب كل ثيم
// (ألوان، لبس، إكسسوار). مش شخصيات من أي أنمي. اللي بدّه صور حقيقية بيحطها من "صور الكروت".

const SKIN = '#f6d7bd';
const LINE = '#1a1a1a';

function eye(cx, cy, color, flip, kind = 'normal') {
  const f = flip ? `translate(${2 * cx},0) scale(-1,1)` : '';
  const up = kind === 'narrow' ? 8 : 14;
  const dn = kind === 'narrow' ? 6 : 12;
  const ry = kind === 'narrow' ? 3.6 : 5.2;
  return `<g transform="${f}"><path d="M${cx - 11},${cy} Q${cx},${cy - up} ${cx + 11},${cy - 2} Q${cx},${cy + dn} ${cx - 11},${cy} Z" fill="#fff"/>` +
    `<ellipse cx="${cx + 1}" cy="${cy}" rx="4.6" ry="${ry}" fill="${color}"/><ellipse cx="${cx + 1}" cy="${cy + 0.5}" rx="2.2" ry="${ry * 0.6}" fill="#111"/>` +
    `<circle cx="${cx + 2.6}" cy="${cy - 2}" r="1.6" fill="#fff"/>` +
    `<path d="M${cx - 12},${cy - 0.5} Q${cx},${cy - up - 1} ${cx + 12},${cy - 3}" stroke="${LINE}" stroke-width="3.2" fill="none" stroke-linecap="round"/></g>`;
}

const BROWS = {
  normal: 'M100,152 Q110,147 120,151 M130,151 Q140,147 150,152',
  firm: 'M99,151 L120,155 M151,151 L130,155',
  soft: 'M101,150 Q110,146 119,149 M131,149 Q140,146 149,150',
};
const FACE = 'M93,150 C93,192 112,212 125,214 C138,212 157,192 157,150 C157,116 93,116 93,150 Z';
const SHOULDERS = 'M44,338 C50,266 86,242 110,236 L140,236 C164,242 200,266 206,338 Z';

function base(c) {
  return (c.behind || '') +
    `<path d="${SHOULDERS}" fill="${c.outfit}" stroke="${LINE}" stroke-width="2"/>` + (c.outfitDetail || '') +
    `<rect x="113" y="200" width="24" height="40" fill="${SKIN}" stroke="${LINE}" stroke-width="1.5"/>` + (c.neck || '') +
    `<path d="${c.hairBack}" fill="${c.hair}" stroke="${c.hairLine}" stroke-width="2" stroke-linejoin="round"/>` +
    `<ellipse cx="92" cy="170" rx="6" ry="9" fill="${SKIN}" stroke="${LINE}" stroke-width="1.5"/><ellipse cx="158" cy="170" rx="6" ry="9" fill="${SKIN}" stroke="${LINE}" stroke-width="1.5"/>` +
    `<path d="${FACE}" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>` +
    eye(110, 168, c.eye, true, c.eyes) + eye(140, 168, c.eye, false, c.eyes) +
    `<path d="${BROWS[c.brows || 'normal']}" stroke="${c.hairLine}" stroke-width="3" fill="none" stroke-linecap="round"/>` +
    `<path d="M125,180 L123,187 L127,187" stroke="#b07a5a" stroke-width="1.6" fill="none"/>` +
    `<path d="${c.mouth || 'M118,198 Q125,201 132,198'}" stroke="#7a3a2a" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
    (c.face || '') +
    `<path d="${c.hairFront}" fill="${c.hair}" stroke="${c.hairLine}" stroke-width="2" stroke-linejoin="round"/>` +
    (c.top || '');
}

const kimono = (inner) => `<path d="M100,238 L125,300 L150,238" stroke="${inner}" stroke-width="8" fill="none"/>`;
const cloak = (g) => `<path d="M44,338 C50,270 82,246 104,240 L96,338 Z M206,338 C200,270 168,246 146,240 L154,338 Z" fill="${g}" stroke="${LINE}" stroke-width="2"/>`;
const buttons = '<circle cx="125" cy="272" r="3.5" fill="#d4af37"/><circle cx="125" cy="298" r="3.5" fill="#d4af37"/>';
const plainBand = (y, color) => `<path d="M90,${y} L160,${y} L160,${y + 12} L90,${y + 12} Z" fill="${color}" stroke="${LINE}" stroke-width="1.5"/>`;

// شعر بأشكال مختلفة (أصلية)
const HAIR = {
  messy: { back: 'M88,164 C82,116 168,116 162,164 Z', front: 'M91,152 C92,120 158,120 159,152 L152,160 L148,140 L139,158 L131,136 L121,158 L113,138 L105,158 L99,140 Z' },
  long: { back: 'M86,150 C84,110 166,110 164,150 L168,252 L150,244 L152,170 L98,170 L100,244 L82,252 Z', front: 'M93,154 C96,116 156,116 157,154 L150,170 C146,146 132,136 125,134 C118,136 104,146 100,170 Z' },
  bob: { back: 'M86,150 C84,112 166,112 164,150 L164,204 L150,200 L150,160 L100,160 L100,200 L86,204 Z', front: 'M93,152 C94,116 156,116 158,152 C150,136 132,130 112,138 L101,164 Z' },
  swept: { back: 'M90,160 C86,118 164,118 160,160 Z', front: 'M90,154 C92,110 166,112 160,150 C148,134 124,130 104,140 L94,164 Z' },
  spiky: { back: 'M86,166 L80,136 L94,140 L90,108 L108,120 L112,92 L126,112 L138,90 L144,118 L160,106 L158,138 L170,138 L164,166 Z', front: 'M93,150 L100,166 L108,148 L116,166 L124,146 L134,164 L142,148 L150,162 L157,148 C140,130 108,130 93,150 Z' },
  topknot: { back: 'M90,160 C86,118 164,118 160,160 Z', front: 'M92,150 C96,122 154,122 158,150 C148,136 102,136 92,150 Z', top: '<ellipse cx="125" cy="112" rx="13" ry="10"/>' },
  braid: { back: 'M88,152 C86,114 164,114 162,152 L160,180 L90,180 Z', front: 'M93,152 C96,118 154,118 157,152 C146,134 110,132 98,160 Z' },
};
const hair = (k) => ({ hairBack: HAIR[k].back, hairFront: HAIR[k].front });

export const CHARACTERS = {
  // ♥ روح "جوجوتسو": أزرق ليلي وبنفسجي وتعاويذ ورقية
  H11: {
    name: 'رايدن', hair: '#1f3b4d', hairLine: '#0b1720', eye: '#7a5cff', outfit: '#1c1f3a', ...hair('messy'),
    outfitDetail: buttons + '<path d="M96,240 L154,240 L150,250 L100,250 Z" fill="#7a3ff0"/>',
    top: '<path d="M140,124 L150,150" stroke="#9b6bff" stroke-width="5" stroke-linecap="round"/>',
  },
  H12: {
    name: 'سيرا', hair: '#b9a3e8', hairLine: '#5d4a8c', eye: '#3fa9ff', outfit: '#1c1f3a', ...hair('long'),
    outfitDetail: buttons,
    top: '<g transform="translate(150,128) rotate(18)"><rect x="-6" y="-14" width="12" height="28" rx="1.5" fill="#f4e4b8" stroke="#6b4b1a"/><path d="M-2,-8 L2,-3 L-2,2 L2,7" stroke="#c0182c" stroke-width="1.8" fill="none"/></g>',
    mouth: 'M119,198 Q125,202 131,198',
  },
  H13: {
    name: 'كايتو', hair: '#121220', hairLine: '#000', eye: '#a77bff', outfit: '#141428', eyes: 'narrow', brows: 'firm', ...hair('topknot'),
    behind: '<path d="M40,338 C46,250 90,226 125,226 C160,226 204,250 210,338 Z" fill="#2b1654" stroke="#1a1a1a" stroke-width="2"/>',
    outfitDetail: '<path d="M106,240 L125,290 L144,240" fill="#7a3ff0" opacity="0.8"/>',
    top: '<ellipse cx="125" cy="112" rx="13" ry="10" fill="#121220" stroke="#000" stroke-width="2"/>',
    mouth: 'M119,199 L131,199',
  },
  // ♦ روح "بليتش": أسود وأبيض وبرتقالي، سيوف وفراشات
  D11: {
    name: 'ريو', hair: '#7a2d1f', hairLine: '#3a120a', eye: '#a0612a', outfit: '#141414', brows: 'firm', ...hair('swept'),
    behind: '<g transform="rotate(28 125 230)"><rect x="121" y="70" width="8" height="170" fill="#e9eef2" stroke="#111" stroke-width="1.5"/><rect x="116" y="238" width="18" height="52" rx="3" fill="#111"/></g>',
    outfitDetail: kimono('#f4f4f4'),
  },
  D12: {
    name: 'هانا', hair: '#2f8f8a', hairLine: '#134542', eye: '#5a6bd8', outfit: '#f4f4f4', ...hair('bob'),
    outfitDetail: kimono('#141414') + '<g transform="translate(78,296)" fill="#ff8fb1"><circle cx="0" cy="-6" r="5"/><circle cx="6" cy="0" r="5"/><circle cx="0" cy="6" r="5"/><circle cx="-6" cy="0" r="5"/><circle cx="0" cy="0" r="3" fill="#ffd166"/></g>',
    mouth: 'M119,198 Q125,202 131,198',
  },
  D13: {
    name: 'تاكا', hair: '#3a3a40', hairLine: '#111', eye: '#5c5c66', outfit: '#141414', eyes: 'narrow', brows: 'firm', ...hair('topknot'),
    outfitDetail: '<path d="M44,338 C50,268 84,244 104,240 L112,338 Z M206,338 C200,268 166,244 146,240 L138,338 Z" fill="#f2f2f2" stroke="#111" stroke-width="2"/>' + kimono('#ff6a13'),
    face: '<path d="M106,196 C110,214 140,214 144,196 C138,206 112,206 106,196 Z" fill="#3a3a40"/>',
    top: '<ellipse cx="125" cy="112" rx="13" ry="10" fill="#3a3a40" stroke="#111" stroke-width="2"/>',
    mouth: '',
  },
  // ♣ روح "العمالقة": زيتي وبني، عباءات وأسوار
  C11: {
    name: 'لوكاس', hair: '#d9b45a', hairLine: '#8a6a1c', eye: '#3f7fbf', outfit: '#8a5a35', ...hair('messy'),
    outfitDetail: '<path d="M104,238 L125,290 L146,238" fill="#f2efe6"/>' + cloak('#556b3e'),
  },
  C12: {
    name: 'إيلا', hair: '#9c4a26', hairLine: '#4d1f0b', eye: '#4a8a5a', outfit: '#8a5a35', ...hair('braid'),
    behind: '<path d="M156,170 C176,200 168,240 176,280" stroke="#9c4a26" stroke-width="14" fill="none" stroke-linecap="round"/><path d="M156,170 C176,200 168,240 176,280" stroke="#4d1f0b" stroke-width="2" fill="none" stroke-dasharray="6 6"/>',
    outfitDetail: '<path d="M104,238 L125,290 L146,238" fill="#f2efe6"/>' + cloak('#556b3e'),
    mouth: 'M119,198 Q125,202 131,198',
  },
  C13: {
    name: 'ماركوس', hair: '#6b6b6b', hairLine: '#2e2e2e', eye: '#5d6d7e', outfit: '#3e4f30', eyes: 'narrow', brows: 'firm', ...hair('swept'),
    behind: '<path d="M38,338 C44,252 88,228 125,228 C162,228 206,252 212,338 Z" fill="#7a2420" stroke="#1a1a1a" stroke-width="2"/>',
    outfitDetail: '<circle cx="104" cy="276" r="6" fill="#d4af37" stroke="#1a1a1a"/><circle cx="104" cy="296" r="6" fill="#c0c0c0" stroke="#1a1a1a"/>',
    face: '<path d="M104,192 C108,220 142,220 146,192 C140,204 110,204 104,192 Z" fill="#6b6b6b"/>',
    mouth: '',
  },
  // ♠ روح "ناروتو": كحلي وبرتقالي، نجوم رمي ولفائف
  S11: {
    name: 'كين', hair: '#1b1b2a', hairLine: '#000', eye: '#2fa5a5', outfit: '#1d2944', brows: 'firm', ...hair('spiky'),
    neck: '<path d="M100,212 C110,224 140,224 150,212 L156,236 C140,248 110,248 94,236 Z" fill="#ff8a1e" stroke="#1a1a1a" stroke-width="2"/>',
    top: plainBand(136, '#3a4a6a'),
  },
  S12: {
    name: 'يوكي', hair: '#5b3c88', hairLine: '#2a1846', eye: '#d0782a', outfit: '#2e4a7d', ...hair('topknot'),
    outfitDetail: '<path d="M100,240 L150,240 L146,252 L104,252 Z" fill="#ff8a1e"/>',
    top: '<ellipse cx="125" cy="112" rx="13" ry="10" fill="#5b3c88" stroke="#2a1846" stroke-width="2"/><path d="M110,106 L142,118" stroke="#c3ccd4" stroke-width="3"/><path d="M142,118 L150,114 L146,122 Z" fill="#c3ccd4"/>',
    mouth: 'M119,198 Q125,202 131,198',
  },
  S13: {
    name: 'شين', hair: '#cfcfcf', hairLine: '#7a7a7a', eye: '#4a4a55', outfit: '#8a3324', eyes: 'narrow', ...hair('swept'),
    face: '<path d="M106,194 C110,222 140,222 144,194 C138,206 112,206 106,194 Z" fill="#e8e8e8" stroke="#9a9a9a"/>',
    top: '<path d="M70,150 L125,104 L180,150 Z" fill="#d9b26a" stroke="#6b4b1a" stroke-width="2"/><path d="M80,146 L170,146" stroke="#6b4b1a" stroke-width="1.5"/>',
    mouth: '',
  },
};

export function portrait(card) {
  const c = CHARACTERS[card.s + card.r];
  return base(c) +
    `<path d="M12,304 L196,304 L196,338 L23,338 Q12,338 12,327 Z" fill="rgba(10,10,16,0.78)"/>` +
    `<text x="104" y="327" text-anchor="middle" font-family="system-ui,Segoe UI,Tahoma,Arial,sans-serif" font-size="17" font-weight="700" fill="#fff">${c.name}</text>`;
}
