// خصوم الكمبيوتر بالطرنيب: بيشوفوا بس إيدهم والورق اللي انلعب (ما بيغشّوا).
import { SUITS, sameCard } from '../core/cards.js';
import { trickWinner } from '../core/tricks.js';
import { legalPlays, minNextBid, team } from '../games/tarneeb.js';

const bySuit = (hand) => Object.fromEntries(SUITS.map((s) => [s, hand.filter((c) => c.s === s).sort((a, b) => b.r - a.r)]));

// تقدير عدد اللمّات اللي بتجيبها الإيد إذا الشكل s طرنيب.
export function estimateTricks(hand, trump) {
  const g = bySuit(hand);
  let t = 0;
  for (const s of SUITS) {
    const cs = g[s], n = cs.length;
    const has = (r) => cs.some((c) => c.r === r);
    if (s === trump) {
      t += cs.filter((c) => c.r >= 13).length + (has(12) && n >= 3 ? 0.6 : 0);
      t += Math.max(0, n - 3) * 0.9;
    } else {
      if (has(14)) t += 1;
      if (has(13) && n >= 2) t += has(14) ? 0.9 : 0.55;
      if (has(12) && n >= 3 && has(13)) t += 0.3;
      if (n <= 1 && g[trump].length >= 3) t += n === 0 ? 0.8 : 0.4; // قطع
    }
  }
  return t;
}

export function bestTrump(hand) {
  let best = SUITS[0], bv = -1;
  for (const s of SUITS) {
    const v = estimateTricks(hand, s) * 10 + hand.filter((c) => c.s === s).length;
    if (v > bv) { bv = v; best = s; }
  }
  return best;
}

export function aiBid(st, seat) {
  const hand = st.hands[seat];
  const tr = bestTrump(hand);
  const mine = estimateTricks(hand, tr);
  const partnerBid = st.bids.find((b) => b.seat === (seat + 2) % 4 && b.bid > 0);
  const partner = partnerBid ? 3.6 : 2.6; // الشريك بيجيب بالمعدل ~3
  const est = Math.floor(mine + partner);
  const min = minNextBid(st);
  if (est >= min && est >= 7) return Math.min(est, 13);
  return 0;
}

export const aiTrump = (st, seat) => bestTrump(st.hands[seat]);

// هل الورقة أعلى ورقة باقية من شكلها (حسب اللي انلعب واللي بإيدي)؟
function isMaster(card, played, hand) {
  for (let r = card.r + 1; r <= 14; r++) {
    const c = { s: card.s, r };
    if (!played.some((p) => sameCard(p, c)) && !hand.some((h) => sameCard(h, c))) return false;
  }
  return true;
}

const lowest = (cs) => cs.reduce((a, b) => (b.r < a.r ? b : a));
const highest = (cs) => cs.reduce((a, b) => (b.r > a.r ? b : a));

export function aiPlay(st, seat) {
  const legal = legalPlays(st, seat);
  if (legal.length === 1) return legal[0];
  const hand = st.hands[seat];
  const trump = st.trump;
  const played = st.played;
  const trick = st.trick;

  if (!trick.length) {
    // افتتاح: ورقة ماستر من شكل جانبي، أو اسحب الطرنيب إذا فريقنا الطالب ومعنا كتير.
    const myTeamDeclared = team(st.high.seat) === team(seat);
    const trumps = hand.filter((c) => c.s === trump);
    if (myTeamDeclared && trumps.length >= 3 && isMaster(highest(trumps), played, hand)) return highest(trumps);
    const masters = legal.filter((c) => c.s !== trump && isMaster(c, played, hand));
    if (masters.length) return highest(masters);
    const side = legal.filter((c) => c.s !== trump);
    if (side.length) {
      // أطول شكل جانبي، أوطى ورقة فيه
      const g = bySuit(side);
      const s = SUITS.filter((x) => g[x].length).sort((a, b) => g[b].length - g[a].length)[0];
      return lowest(g[s]);
    }
    return lowest(legal);
  }

  const winner = trickWinner(trick, trump);
  const partnerWinning = winner === (seat + 2) % 4;
  const last = trick.length === 3;
  const winCard = trick.find((p) => p.seat === winner).card;
  const beats = (c) => trickWinner([...trick, { seat, card: c }], trump) === seat;
  const winners = legal.filter(beats);

  if (partnerWinning && (last || isMaster(winCard, played, hand) || (winCard.s === trump && trick[0].card.s !== trump))) {
    return lowestDiscard(legal, trump);
  }
  if (winners.length) {
    // إذا آخر واحد: أوطى ورقة رابحة. وإلا: أعلى ورقة إذا كانت ماستر، أو أوطى رابحة.
    if (last) return lowest(winners);
    const nonTrump = winners.filter((c) => c.s !== trump);
    const masters = nonTrump.filter((c) => isMaster(c, played, hand));
    if (masters.length) return lowest(masters);
    if (nonTrump.length) return highest(nonTrump);
    return lowest(winners);
  }
  return lowestDiscard(legal, trump);
}

function lowestDiscard(legal, trump) {
  const side = legal.filter((c) => c.s !== trump);
  return lowest(side.length ? side : legal);
}
