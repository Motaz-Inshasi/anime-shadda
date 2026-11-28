// صور الشب/البنت/الشيخ: شخصيات الأنمي مرسومة بالكود بأسلوب fan-art بسيط
// (لون الشعر، شكله، اللبس، الإكسسوار المميّز). ما في أي رسمة رسمية منسوخة.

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

function brows(kind, color = LINE) {
  const d = kind === 'angry'
    ? 'M98,150 L120,156 M152,150 L130,156'
    : 'M100,152 Q110,147 120,151 M130,151 Q140,147 150,152';
  return `<path d="${d}" stroke="${color}" stroke-width="3" fill="none" stroke-linecap="round"/>`;
}

const FACE = 'M93,150 C93,192 112,212 125,214 C138,212 157,192 157,150 C157,116 93,116 93,150 Z';
const SHOULDERS = 'M50,334 C54,266 88,242 110,236 L140,236 C162,242 196,266 200,334 Z';

function base(c) {
  const eyes = c.eyes === 'blind' ? '' : c.eyes === 'one'
    ? eye(110, 168, c.eye, true)
    : eye(110, 168, c.eye, true, c.eyes) + eye(140, 168, c.eye, false, c.eyes);
  return (c.behind || '') +
    `<path d="${SHOULDERS}" fill="${c.outfit}" stroke="${LINE}" stroke-width="2"/>` + (c.outfitDetail || '') +
    `<rect x="113" y="200" width="24" height="40" fill="${SKIN}" stroke="${LINE}" stroke-width="1.5"/>` + (c.neck || '') +
    `<path d="${c.hairBack}" fill="${c.hair}" stroke="${c.hairLine}" stroke-width="2" stroke-linejoin="round"/>` +
    `<ellipse cx="92" cy="170" rx="6" ry="9" fill="${SKIN}" stroke="${LINE}" stroke-width="1.5"/><ellipse cx="158" cy="170" rx="6" ry="9" fill="${SKIN}" stroke="${LINE}" stroke-width="1.5"/>` +
    `<path d="${FACE}" fill="${SKIN}" stroke="${LINE}" stroke-width="2"/>` +
    eyes + (c.eyes === 'blind' ? '' : brows(c.brows, c.browColor)) +
    `<path d="M125,180 L123,187 L127,187" stroke="#b07a5a" stroke-width="1.6" fill="none"/>` +
    `<path d="${c.mouth || 'M118,198 Q125,201 132,198'}" stroke="#7a3a2a" stroke-width="2.2" fill="none" stroke-linecap="round"/>` +
    (c.face || '') +
    `<path d="${c.hairFront}" fill="${c.hair}" stroke="${c.hairLine}" stroke-width="2" stroke-linejoin="round"/>` +
    (c.top || '');
}

const shihakusho = `<path d="M100,238 L125,300 L150,238" stroke="#f4f4f4" stroke-width="8" fill="none"/><path d="M96,236 L125,306 L154,236" stroke="${LINE}" stroke-width="1.5" fill="none"/>`;
const cloak = (g) => `<path d="M50,334 C54,270 84,246 104,240 L96,334 Z M200,334 C196,270 166,246 146,240 L154,334 Z" fill="${g}" stroke="${LINE}" stroke-width="2"/>`;
const aotJacket = `<path d="M104,238 L125,290 L146,238" fill="#f2efe6" stroke="${LINE}" stroke-width="1.5"/><path d="M84,270 L112,334 M166,270 L138,334" stroke="#3a2a1c" stroke-width="5"/>`;
const plate = (x, y, w, h, rot = 0) =>
  `<g transform="rotate(${rot} ${x + w / 2} ${y + h / 2})"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#c3ccd4" stroke="${LINE}" stroke-width="1.5"/><circle cx="${x + 5}" cy="${y + h / 2}" r="1.6" fill="#555"/><circle cx="${x + w - 5}" cy="${y + h / 2}" r="1.6" fill="#555"/></g>`;

export const CHARACTERS = {
  // ♥ جوجوتسو كايسن
  H11: {
    name: 'يوجي', hair: '#f2a3a0', hairLine: '#8a3f3f', eye: '#8a5a2b', outfit: '#1f2340',
    behind: '<path d="M90,250 C92,214 158,214 160,250 Z" fill="#c53030" stroke="#1a1a1a" stroke-width="2"/>',
    outfitDetail: '<circle cx="125" cy="270" r="3.5" fill="#d4af37"/><circle cx="125" cy="296" r="3.5" fill="#d4af37"/>',
    hairBack: 'M92,160 C86,122 164,122 158,160 Z',
    hairFront: 'M92,152 L96,124 L108,132 L112,108 L122,126 L130,104 L136,126 L148,110 L150,132 L160,126 L158,154 C150,142 134,138 128,140 L124,160 L118,141 C108,142 98,146 92,152 Z',
    face: '<path d="M103,178 L111,178 M139,178 L147,178" stroke="#b04040" stroke-width="1.6"/>',
  },
  H12: {
    name: 'نوبارا', hair: '#c96f35', hairLine: '#7a3d14', eye: '#7a4a2a', outfit: '#1f2340',
    hairBack: 'M86,150 C84,110 166,110 164,150 L166,206 L148,200 L150,160 L100,160 L102,200 L84,206 Z',
    hairFront: 'M93,152 C94,116 156,116 158,152 C150,134 130,128 110,138 L100,166 Z',
    outfitDetail: '<circle cx="125" cy="272" r="3.5" fill="#d4af37"/><circle cx="125" cy="298" r="3.5" fill="#d4af37"/>' +
      '<g transform="rotate(-28 172 262)"><rect x="168" y="232" width="7" height="62" rx="2" fill="#6b4423" stroke="#1a1a1a"/><rect x="156" y="222" width="32" height="16" rx="3" fill="#8c96a0" stroke="#1a1a1a"/></g>' +
      '<path d="M66,282 L80,276 M68,296 L82,290 M70,310 L84,304" stroke="#9aa4ad" stroke-width="3" stroke-linecap="round"/>',
  },
  H13: {
    name: 'غوجو', hair: '#f3f5fb', hairLine: '#8c96b8', eye: '#4fc3f7', outfit: '#1b1f38', eyes: 'blind',
    neck: '<path d="M106,206 L144,206 L148,244 L102,244 Z" fill="#1b1f38" stroke="#1a1a1a" stroke-width="2"/>',
    hairBack: 'M88,166 L84,128 L96,130 L92,94 L110,110 L114,76 L126,100 L136,74 L142,104 L158,90 L154,128 L166,128 L162,166 C150,138 100,138 88,166 Z',
    hairFront: 'M94,152 L100,132 L110,146 L118,126 L126,146 L134,126 L142,146 L150,132 L156,152 L150,150 L125,148 L100,150 Z',
    top: '<path d="M88,154 L162,154 L162,180 L88,180 Z" fill="#111" stroke="#000" stroke-width="1"/><path d="M98,166 L152,166" stroke="#2fb3ff" stroke-width="1" opacity="0.6"/>',
    mouth: 'M116,198 Q126,204 134,197',
  },
  // ♦ بليتش
  D11: {
    name: 'إيتشيغو', hair: '#ff8a1e', hairLine: '#a24d08', eye: '#7a4a2a', outfit: '#141414', brows: 'angry',
    behind: '<g transform="rotate(-32 125 230)"><rect x="112" y="40" width="34" height="200" fill="#20232a" stroke="#c9d1d9" stroke-width="3"/><path d="M112,40 L146,40 L146,64 Z" fill="#c9d1d9"/><rect x="118" y="240" width="22" height="60" fill="#e8e8e8" stroke="#1a1a1a"/></g>',
    outfitDetail: shihakusho,
    hairBack: 'M84,176 L72,150 L88,148 L76,118 L98,124 L94,94 L114,110 L122,82 L134,108 L150,88 L152,118 L174,112 L162,146 L178,150 L166,176 Z',
    hairFront: 'M93,150 L100,168 L108,148 L116,168 L124,146 L134,166 L140,148 L150,164 L157,148 C140,128 108,128 93,150 Z',
    mouth: 'M118,199 L132,199',
  },
  D12: {
    name: 'روكيا', hair: '#1c1c28', hairLine: '#000', eye: '#7b68ee', outfit: '#141414',
    behind: '<g transform="rotate(32 125 230)"><rect x="121" y="60" width="10" height="180" fill="#fdfdff" stroke="#9bb3c9" stroke-width="2"/><path d="M121,60 L131,60 L126,46 Z" fill="#fdfdff" stroke="#9bb3c9"/><rect x="116" y="240" width="20" height="50" fill="#fdfdff" stroke="#1a1a1a"/><path d="M126,290 C110,310 140,316 120,334" stroke="#fdfdff" stroke-width="5" fill="none"/></g>',
    outfitDetail: shihakusho,
    hairBack: 'M86,152 C84,112 166,112 164,152 L162,196 L150,190 L150,160 L100,160 L100,190 L88,196 Z',
    hairFront: 'M93,152 C96,116 156,116 158,152 L150,150 C146,134 136,130 128,131 L128,174 L123,174 L122,132 C112,134 102,140 100,154 Z',
  },
  D13: {
    name: 'بياكويا', hair: '#15151c', hairLine: '#000', eye: '#8f9bb0', outfit: '#f6f6f6', eyes: 'narrow',
    outfitDetail: '<path d="M96,240 L125,300 L154,240" fill="#141414"/><path d="M84,236 C100,256 150,256 166,236 L172,250 C150,270 100,270 78,250 Z" fill="#e3ece0" stroke="#1a1a1a" stroke-width="1.5"/><path d="M78,250 L66,320 L84,320 Z" fill="#e3ece0" stroke="#1a1a1a" stroke-width="1.5"/>',
    hairBack: 'M86,150 C84,110 166,110 164,150 L168,250 L150,240 L152,170 L98,170 L100,240 L82,250 Z',
    hairFront: 'M93,154 C96,116 156,116 157,154 L150,172 C146,146 132,136 125,134 C118,136 104,146 100,172 Z',
    top: '<g fill="#fafafa" stroke="#1a1a1a" stroke-width="1.3"><rect x="96" y="118" width="7" height="22" rx="2" transform="rotate(-30 99 129)"/><rect x="106" y="111" width="7" height="22" rx="2" transform="rotate(-20 109 122)"/><rect x="116" y="107" width="7" height="22" rx="2" transform="rotate(-10 119 118)"/></g>',
    mouth: 'M119,199 L131,199',
  },
  // ♣ هجوم العمالقة
  C11: {
    name: 'إيرين', hair: '#5b3a22', hairLine: '#2e1b0e', eye: '#2fb38a', outfit: '#8a5a35', brows: 'angry',
    behind: '<path d="M78,252 C70,150 180,150 172,252 Z" fill="#4f6b3c" stroke="#1a1a1a" stroke-width="2"/>',
    outfitDetail: aotJacket + cloak('#4f6b3c'),
    hairBack: 'M86,162 C82,112 168,112 164,162 L160,192 L150,170 L100,170 L90,192 Z',
    hairFront: 'M92,154 C94,116 156,116 158,154 L150,162 L146,140 L136,160 L128,138 L120,162 L112,140 L104,162 L100,144 Z',
  },
  C12: {
    name: 'ميكاسا', hair: '#17171d', hairLine: '#000', eye: '#6b7280', outfit: '#8a5a35',
    behind: '<path d="M78,252 C70,150 180,150 172,252 Z" fill="#4f6b3c" stroke="#1a1a1a" stroke-width="2"/>',
    outfitDetail: aotJacket + cloak('#4f6b3c'),
    neck: '<path d="M100,212 C110,224 140,224 150,212 L156,236 C140,248 110,248 94,236 Z" fill="#b3202a" stroke="#1a1a1a" stroke-width="2"/><path d="M144,236 L160,300 L146,298 L134,240 Z" fill="#b3202a" stroke="#1a1a1a" stroke-width="2"/>',
    hairBack: 'M86,150 C84,112 166,112 164,150 L164,204 L150,200 L150,160 L100,160 L100,200 L86,204 Z',
    hairFront: 'M93,152 C96,116 156,116 157,152 L152,162 L146,142 L138,160 L132,140 L124,162 L118,140 L110,160 L104,142 L98,162 Z',
  },
  C13: {
    name: 'ليفاي', hair: '#17171d', hairLine: '#000', eye: '#7d8ea3', outfit: '#8a5a35', eyes: 'narrow',
    behind: '<path d="M78,252 C70,150 180,150 172,252 Z" fill="#4f6b3c" stroke="#1a1a1a" stroke-width="2"/>',
    outfitDetail: aotJacket + cloak('#4f6b3c'),
    neck: '<path d="M112,224 L138,224 L132,252 L125,262 L118,252 Z" fill="#fbfbfb" stroke="#1a1a1a" stroke-width="1.5"/>',
    hairBack: 'M90,158 C86,118 164,118 160,158 Z',
    hairFront: 'M90,156 C88,112 162,112 160,156 L156,152 L150,172 L146,146 C140,136 132,132 127,132 L124,168 L119,138 C110,138 100,144 96,158 L94,170 Z',
    mouth: 'M119,199 L131,199',
  },
  // ♠ ناروتو
  S11: {
    name: 'ناروتو', hair: '#f7d038', hairLine: '#a8780a', eye: '#2b8cff', outfit: '#ff8a1e',
    outfitDetail: '<path d="M68,262 C84,246 104,240 112,238 L138,238 C146,240 166,246 182,262 L176,272 C160,258 140,252 125,252 C110,252 90,258 74,272 Z" fill="#1a1a2a"/><path d="M125,252 L125,334" stroke="#f4f4f4" stroke-width="4"/>',
    hairBack: 'M84,172 L74,142 L90,146 L80,112 L100,124 L100,92 L116,112 L126,84 L136,110 L152,90 L152,122 L172,110 L162,144 L178,142 L166,172 Z',
    hairFront: 'M94,146 L102,164 L110,146 L118,166 L125,146 L132,164 L140,146 L148,162 L156,146 Z',
    face: '<path d="M98,180 L110,182 M98,186 L110,186 M98,192 L110,190 M152,180 L140,182 M152,186 L140,186 M152,192 L140,190" stroke="#5a3a2a" stroke-width="1.6"/>',
    top: '<path d="M88,134 L162,134 L162,146 L88,146 Z" fill="#1d2944" stroke="#1a1a1a" stroke-width="1.5"/>' + plate(104, 131, 42, 17) +
      '<path d="M88,140 C80,150 74,166 66,172 M88,142 C82,158 82,174 74,186" stroke="#1d2944" stroke-width="5" fill="none" stroke-linecap="round"/>',
    mouth: 'M116,197 Q125,205 134,197',
  },
  S12: {
    name: 'ساكورا', hair: '#f5a3c0', hairLine: '#b05a7c', eye: '#2fa86a', outfit: '#c8323c',
    outfitDetail: '<path d="M112,238 L138,238 L136,250 L114,250 Z" fill="#f4f4f4"/>',
    hairBack: 'M88,150 C86,110 164,110 162,150 L166,232 L148,226 L150,170 L100,170 L102,226 L84,232 Z',
    hairFront: 'M93,152 C96,118 154,118 157,152 L150,170 C146,150 136,140 126,138 C116,140 104,150 100,170 Z',
    top: '<path d="M92,136 C100,114 150,114 158,136 L154,142 C146,124 104,124 96,142 Z" fill="#b3202a" stroke="#1a1a1a" stroke-width="1.5"/>' + plate(108, 116, 34, 13),
  },
  S13: {
    name: 'كاكاشي', hair: '#d8dde3', hairLine: '#7d858d', eye: '#2a2a2a', outfit: '#5d7a3a', eyes: 'one',
    outfitDetail: '<path d="M96,240 C96,280 154,280 154,240" fill="#1d2944"/><rect x="74" y="276" width="22" height="16" rx="2" fill="#4c6630" stroke="#1a1a1a"/><rect x="154" y="276" width="22" height="16" rx="2" fill="#4c6630" stroke="#1a1a1a"/>',
    hairBack: 'M90,162 L80,130 L96,132 L84,98 L106,112 L104,80 L122,104 L126,70 L138,102 L150,86 L150,118 L166,122 L160,152 Z',
    hairFront: 'M92,150 L98,132 L106,144 L112,128 L120,142 L128,126 L136,140 L146,130 L158,146 C140,136 110,136 92,150 Z',
    face: '<path d="M93,178 C94,198 112,214 125,214 C138,214 156,198 157,178 C146,182 104,182 93,178 Z" fill="#1d2944" stroke="#1a1a1a" stroke-width="1.5"/><rect x="113" y="208" width="24" height="32" fill="#1d2944"/>',
    mouth: '',
    top: '<path d="M88,128 L162,140 L162,154 L88,142 Z" fill="#1d2944" stroke="#1a1a1a" stroke-width="1.5"/>' + plate(104, 128, 42, 15, 9) +
      '<path d="M128,150 L162,154 L162,184 L132,178 Z" fill="#1d2944" stroke="#1a1a1a" stroke-width="1.5"/><path d="M106,158 L106,178" stroke="#a33" stroke-width="1.6"/>',
  },
};

export function portrait(card) {
  const c = CHARACTERS[card.s + card.r];
  return base(c) +
    `<rect x="50" y="306" width="150" height="28" fill="rgba(10,10,16,0.82)"/>` +
    `<text x="125" y="326" text-anchor="middle" font-family="system-ui,Segoe UI,Tahoma,Arial,sans-serif" font-size="17" font-weight="700" fill="#fff">${c.name}</text>`;
}
