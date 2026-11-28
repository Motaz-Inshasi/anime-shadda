// خصوم الكمبيوتر بالتركس.
import { sameCard } from '../core/cards.js';
import { trickWinner } from '../core/tricks.js';
import { legalPlays, doublable, trexMoves } from '../games/trex.js';

const lowest = (cs) => cs.reduce((a, b) => (b.r < a.r ? b : a));
const highest = (cs) => cs.reduce((a, b) => (b.r > a.r ? b : a));
const count = (hand, s) => hand.filter((c) => c.s === s).length;

// تقدير "الخطر" لكل عقد (أقل = أحسن). التركس دايمًا موجب فبنفضّله لما الإيد مناسبة.
export function contractRisk(hand, k) {
  const high = hand.filter((c) => c.r >= 11).length;
  const qRisk = hand.filter((c) => c.r === 12).reduce((a, q) => a + (count(hand, q.s) >= 4 ? 0.4 : 1.2), 0);
  const kH = hand.some((c) => c.s === 'H' && c.r === 13) ? (count(hand, 'H') >= 4 ? 0.8 : 2.5) : 0;
  const dRisk = hand.filter((c) => c.s === 'D' && c.r >= 9).length * 0.6 + Math.max(0, count(hand, 'D') - 3) * 0.2;
  switch (k) {
    case 'ltoosh': return high * 0.8 + hand.filter((c) => c.r === 14).length;
    case 'banat': return qRisk + hand.filter((c) => c.r > 12).length * 0.3;
    case 'dinari': return dRisk;
    case 'sheikh': return kH + hand.filter((c) => c.s === 'H' && c.r === 14).length * 0.8;
    case 'complex': return high * 0.5 + qRisk + kH + dRisk;
    case 'trex': {
      // إيد حلوة للتركس: معها شباب وورق قريب منهم.
      const near = hand.filter((c) => c.r >= 9 && c.r <= 13).length;
      return 3.5 - hand.filter((c) => c.r === 11).length * 0.8 - near * 0.15;
    }
  }
  return 5;
}

export function aiContract(st, seat) {
  const hand = st.hands[seat];
  // التركس موجب، فبنأجّله لآخر المملكة إلا إذا الإيد كتير حلوة إله.
  const opts = st.left.map((k) => ({ k, v: contractRisk(hand, k) + (k === 'trex' && st.left.length > 1 ? 0.8 : 0) }));
  return opts.sort((a, b) => a.v - b.v)[0].k;
}

export function aiDoubles(st, seat) {
  const hand = st.hands[seat];
  return doublable(st, seat).filter((c) => {
    const n = count(hand, c.s);
    if (c.r === 13) return n >= 5 || (n >= 4 && !hand.some((h) => h.s === 'H' && h.r === 14));
    const higher = hand.filter((h) => h.s === c.s && h.r > 12).length;
    return n >= 4 && higher === 0;
  });
}

function danger(card, contract) {
  let d = 0;
  const q = contract === 'banat' || contract === 'complex';
  const k = contract === 'sheikh' || contract === 'complex';
  if (q && card.r === 12) d += 25;
  if (k && card.s === 'H' && card.r === 13) d += 75;
  if ((contract === 'dinari' || contract === 'complex') && card.s === 'D') d += 10;
  return d;
}

export function aiPlay(st, seat) {
  const legal = legalPlays(st, seat);
  if (legal.length === 1) return legal[0];
  const k = st.contract;
  const trick = st.trick;
  const hand = st.hands[seat];

  if (!trick.length) {
    // افتتاح: أوطى ورقة من شكل ما فيه ورق خطير عندي، وبنتجنّب نفتح بورقة خطيرة.
    const safe = legal.filter((c) => !danger(c, k) && !hand.some((h) => h.s === c.s && danger(h, k)));
    const pool = safe.length ? safe : legal.filter((c) => !danger(c, k));
    return lowest(pool.length ? pool : legal);
  }

  const lead = trick[0].card.s;
  const following = legal[0].s === lead;
  const winSeat = trickWinner(trick, null);
  const winCard = trick.find((p) => p.seat === winSeat).card;
  const last = trick.length === 3;

  if (following) {
    const under = legal.filter((c) => c.r < winCard.r);
    if (under.length) {
      // انزل تحت الرابح بأعلى ورقة ممكنة — والورقة الخطيرة إذا بتمشي تحت الرابح فهي فرصة نتخلص منها.
      const risky = under.filter((c) => danger(c, k));
      return risky.length ? highest(risky) : highest(under);
    }
    // مجبور تاخد: إذا آخر واحد خليك بأعلى ورقة غير خطيرة، وإلا أوطى ورقة.
    const notDanger = legal.filter((c) => !danger(c, k));
    if (last) return notDanger.length ? highest(notDanger) : lowest(legal);
    return notDanger.length ? lowest(notDanger) : lowest(legal);
  }
  // ما معك من الشكل: تخلّص من الأخطر، وبعدين أعلى ورقة.
  const risky = legal.filter((c) => danger(c, k));
  if (risky.length) return risky.reduce((a, b) => (danger(b, k) > danger(a, k) || (danger(b, k) === danger(a, k) && b.r > a.r) ? b : a));
  return highest(legal);
}

// التركس: بنختار الحركة اللي بتفتح أكتر ورق إلنا، وبنأخّر فتح أشكال ما إلنا فيها شي.
export function aiTrex(st, seat) {
  const moves = trexMoves(st, seat);
  if (!moves.length) return null;
  const hand = st.hands[seat];
  let best = moves[0], bv = -Infinity;
  for (const m of moves) {
    const sameSuit = hand.filter((c) => c.s === m.s && !sameCard(c, m));
    let v = 0;
    if (m.r === 11) v += sameSuit.length * 2 - 1;
    else {
      const dir = m.r > 11 ? 1 : -1;
      // في ورق إلي بعد هالورقة بنفس الاتجاه؟
      v += sameSuit.filter((c) => (dir > 0 ? c.r > m.r : c.r < m.r)).length * 1.5;
      // ورقة طرفية (A أو 2) ما بتفتح لحدا شي
      if (m.r === 14 || m.r === 2) v += 1;
    }
    v += Math.abs(m.r - 8) * 0.05;
    if (v > bv) { bv = v; best = m; }
  }
  return best;
}

