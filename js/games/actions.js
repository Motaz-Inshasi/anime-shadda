// تنفيذ حركة لاعب على الحالة (نفس الكود للعب المحلي وللعب عبر الشبكة).
// بالشبكة جوال صاحب الغرفة هو الحكم: بيستقبل الحركة، بيتحقق منها هون، وبيبعت لكل لاعب نسخته.
import * as T from './tarneeb.js';
import * as X from './trex.js';

const cleanCard = (c) => {
  if (!c || typeof c !== 'object') throw new Error('bad card');
  const s = String(c.s), r = Number(c.r);
  if (!/^[SHCD]$/.test(s) || !Number.isInteger(r) || r < 2 || r > 14) throw new Error('bad card');
  return { s, r };
};

// a: { k: 'bid'|'trump'|'contract'|'double'|'play'|'pass'|'next', v?, card?, cards? }
export function perform(st, seat, a) {
  if (!a || typeof a !== 'object') throw new Error('bad action');
  const tarneeb = st.game === 'tarneeb';
  switch (a.k) {
    case 'bid': if (!tarneeb) break; return T.placeBid(st, seat, Number(a.v));
    case 'trump': if (!tarneeb) break; return T.chooseTrump(st, seat, String(a.v));
    case 'contract': if (tarneeb) break; return X.chooseContract(st, seat, String(a.v));
    case 'double': if (tarneeb) break; return X.declareDoubles(st, seat, (Array.isArray(a.cards) ? a.cards : []).slice(0, 5).map(cleanCard));
    case 'play': {
      const c = cleanCard(a.card);
      if (tarneeb) return T.playCard(st, seat, c);
      return st.phase === 'trex' ? X.trexPlay(st, seat, c) : X.playCard(st, seat, c);
    }
    case 'pass': if (tarneeb) break; return X.trexPass(st, seat);
    case 'next': return tarneeb ? T.nextRound(st) : X.nextContract(st);
  }
  throw new Error('unknown action');
}

// نسخة اللاعب: ورقه هو بس، وورق الباقي مخفي (بس العدد).
export const HIDDEN = { s: 'X', r: 0 };
export function viewFor(st, seat) {
  const v = { ...st };
  if (st.hands) v.hands = st.hands.map((h, i) => (i === seat ? h : h.map(() => HIDDEN)));
  // taken بيضل: كل اللمّات بتنلعب مكشوفة قدّام الكل، فهو مش سر
  return v;
}
