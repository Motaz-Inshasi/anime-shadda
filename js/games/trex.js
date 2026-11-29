// منطق التركس (فرادى، 4 ممالك). نسختين: "ممالك" (5 عقود) و"كومبلكس" (عقدين).
import { deal, removeCard, nextSeat, sameCard } from '../core/cards.js';
import { followSuitCards, trickWinner } from '../core/tricks.js';
import { cryptoRand32 } from '../core/rng.js';

export const CONTRACTS = {
  kingdoms: ['ltoosh', 'banat', 'dinari', 'sheikh', 'trex'],
  complex: ['complex', 'trex'],
};
export const CONTRACT_NAME = { ltoosh: 'لطوش', banat: 'بنات', dinari: 'ديناري', sheikh: 'شيخ الكبة', trex: 'تركس', complex: 'كومبلكس' };

export const PTS = { trick: -15, queen: -25, diamond: -10, king: -75 };
export const TREX_PTS = [200, 150, 100, 50];

const isQueen = (c) => c.r === 12;
const isKingH = (c) => c.s === 'H' && c.r === 13;
const hasQueens = (k) => k === 'banat' || k === 'complex';
const hasKing = (k) => k === 'sheikh' || k === 'complex';

// مين معه سبعة الكبة (7♥)
export const sevenHeartsSeat = (hands) => hands.findIndex((h) => h.some((c) => c.s === 'H' && c.r === 7));

// الورق بيتوزّع أول، وصاحب المملكة بيشوف إيده وبعدين بيختار العقد.
// المملكة الأولى لِلّي معه سبعة الكبة بأول توزيعة (إلا إذا انحدد صاحبها صراحة، للاختبارات).
export function newTrex({ variant = 'kingdoms', doubling = true, owner } = {}, rand32 = cryptoRand32) {
  if (!CONTRACTS[variant]) throw new Error('variant');
  const hands = deal(rand32);
  if (owner === undefined) owner = sevenHeartsSeat(hands);
  return {
    hands,
    game: 'trex', variant, doubling,
    scores: [0, 0, 0, 0],
    owner, kingdomsDone: 0,
    left: CONTRACTS[variant].slice(),
    phase: 'choose', turn: owner,
    contract: null, history: [], winner: null,
  };
}

export function chooseContract(st, seat, contract) {
  if (st.phase !== 'choose' || seat !== st.owner) throw new Error('not owner');
  if (!st.left.includes(contract)) throw new Error('contract used');
  const s = {
    ...st, contract, roundPts: [0, 0, 0, 0],
    doubled: [], taken: [[], [], [], []], trick: [], lastTrick: null, tricks: [0, 0, 0, 0], played: [],
    layout: { S: null, H: null, C: null, D: null }, finished: [], passes: 0,
  };
  if (contract === 'trex') return { ...s, phase: 'trex', turn: st.owner };
  if (st.doubling && (hasQueens(contract) || hasKing(contract))) {
    const first = firstDoubler(s, st.owner, 0);
    if (first >= 0) return { ...s, phase: 'double', turn: first, doubleAsked: [] };
  }
  return { ...s, phase: 'play', turn: st.owner };
}

// الأوراق اللي بيقدر اللاعب يدبّلها بهالعقد.
export function doublable(st, seat) {
  const k = st.contract;
  return st.hands[seat].filter((c) => (hasQueens(k) && isQueen(c)) || (hasKing(k) && isKingH(c)));
}

function firstDoubler(st, from, startOffset) {
  for (let i = startOffset; i < 4; i++) {
    const s = (from + i) % 4;
    if (doublable(st, s).length) return s;
  }
  return -1;
}

export function declareDoubles(st, seat, cards) {
  if (st.phase !== 'double' || seat !== st.turn) throw new Error('not your turn');
  const ok = doublable(st, seat);
  for (const c of cards) if (!ok.some((o) => sameCard(o, c))) throw new Error('cannot double');
  const s = { ...st, doubled: [...st.doubled, ...cards.map((c) => ({ ...c, by: seat }))], doubleAsked: [...st.doubleAsked, seat] };
  const offset = ((seat - st.owner + 4) % 4) + 1;
  const nxt = firstDoubler(s, st.owner, offset);
  return nxt >= 0 ? { ...s, turn: nxt } : { ...s, phase: 'play', turn: st.owner };
}

export function legalPlays(st, seat) {
  if (seat !== st.turn) return [];
  if (st.phase === 'trex') return trexMoves(st, seat);
  if (st.phase !== 'play') return [];
  const hand = st.hands[seat];
  let opts = followSuitCards(hand, st.trick);
  // شيخ الكبة: إذا ما معك من الشكل ومعك الشيخ، لازم تنزّله.
  if (hasKing(st.contract) && st.trick.length && !hand.some((c) => c.s === st.trick[0].card.s)) {
    const k = hand.find(isKingH);
    if (k) opts = [k];
  }
  return opts;
}

// العقاب على لمّة وحدة لكل لاعب (مع الدبل).
export function trickPenalty(contract, cards, winner, doubled) {
  const pts = [0, 0, 0, 0];
  const add = (s, v) => { pts[s] += v; };
  for (const c of cards) {
    const dbl = doubled.find((d) => sameCard(d, c));
    if (hasQueens(contract) && isQueen(c)) {
      add(winner, dbl ? 2 * PTS.queen : PTS.queen);
      if (dbl && dbl.by !== winner) add(dbl.by, -PTS.queen);
    }
    if (hasKing(contract) && isKingH(c)) {
      add(winner, dbl ? 2 * PTS.king : PTS.king);
      if (dbl && dbl.by !== winner) add(dbl.by, -PTS.king);
    }
    if ((contract === 'dinari' || contract === 'complex') && c.s === 'D') add(winner, PTS.diamond);
  }
  if (contract === 'ltoosh' || contract === 'complex') add(winner, PTS.trick);
  return pts;
}

function contractOver(st) {
  const k = st.contract;
  if (st.hands.every((h) => h.length === 0)) return true;
  const out = st.played;
  if (k === 'banat') return out.filter(isQueen).length === 4;
  if (k === 'dinari') return out.filter((c) => c.s === 'D').length === 13;
  if (k === 'sheikh') return out.some(isKingH);
  return false;
}

export function playCard(st, seat, card) {
  if (st.phase !== 'play' || seat !== st.turn) throw new Error('not your turn');
  if (!legalPlays(st, seat).some((c) => sameCard(c, card))) throw new Error('illegal card');
  const hands = st.hands.slice();
  hands[seat] = removeCard(hands[seat], card);
  const trick = [...st.trick, { seat, card }];
  const s = { ...st, hands, trick };
  if (trick.length < 4) return { ...s, turn: nextSeat(seat) };

  const w = trickWinner(trick, null);
  const cards = trick.map((p) => p.card);
  const pen = trickPenalty(st.contract, cards, w, st.doubled);
  const tricks = st.tricks.slice(); tricks[w]++;
  const taken = st.taken.slice(); taken[w] = [...taken[w], ...cards];
  const done = {
    ...s, tricks, taken, trick: [], lastTrick: { cards: trick, winner: w }, turn: w,
    played: [...st.played, ...cards], roundPts: st.roundPts.map((v, i) => v + pen[i]),
  };
  return contractOver(done) ? endContract(done) : done;
}

// ───── شو أكل كل لاعب بهالعقد (معلومة عامة: كل اللمّات بتنلعب مكشوفة) ─────
const isDoubled = (st, c) => (st.doubled || []).some((d) => sameCard(d, c));
export function eaten(st, seat) {
  const k = st.contract;
  const t = (st.taken && st.taken[seat]) || [];
  return {
    tricks: st.tricks ? st.tricks[seat] : 0,
    diamonds: k === 'dinari' || k === 'complex' ? t.filter((c) => c.s === 'D').length : 0,
    queens: hasQueens(k) ? t.filter(isQueen).length : 0,
    king: hasKing(k) && t.some(isKingH),
    // البنت أو الشيخ المدبّلين اللي أكلهم هاللاعب
    doubled: t.filter((c) => ((hasQueens(k) && isQueen(c)) || (hasKing(k) && isKingH(c))) && isDoubled(st, c)),
  };
}

// الأوراق اللي دبّلها اللاعب ولسا بإيده (مكشوفة قدّامه عالطاولة)
export function openDoubles(st, seat) {
  const out = [...(st.played || []), ...(st.trick || []).map((p) => p.card)];
  return (st.doubled || []).filter((d) => d.by === seat && !out.some((c) => sameCard(c, d)));
}
export const doubledCard = (st, c) => st.game === 'trex' && isDoubled(st, c);

// ───── التركس (التنزيل من الشب) ─────
export function trexMoves(st, seat) {
  if (st.phase !== 'trex' || seat !== st.turn) return [];
  return st.hands[seat].filter((c) => {
    const L = st.layout[c.s];
    if (!L) return c.r === 11;
    return c.r === L.lo - 1 || c.r === L.hi + 1;
  });
}

function nextActiveTrex(st, from) {
  let s = from;
  for (let i = 0; i < 4; i++) {
    s = nextSeat(s);
    if (!st.finished.includes(s)) return s;
  }
  return -1;
}

export function trexPlay(st, seat, card) {
  if (st.phase !== 'trex' || seat !== st.turn) throw new Error('not your turn');
  if (!trexMoves(st, seat).some((c) => sameCard(c, card))) throw new Error('illegal card');
  const hands = st.hands.slice();
  hands[seat] = removeCard(hands[seat], card);
  const L = st.layout[card.s];
  const layout = { ...st.layout, [card.s]: L ? { lo: Math.min(L.lo, card.r), hi: Math.max(L.hi, card.r) } : { lo: 11, hi: 11 } };
  let finished = st.finished;
  if (hands[seat].length === 0) finished = [...finished, seat];
  const s = { ...st, hands, layout, finished, passes: 0, lastMove: { seat, card } };
  if (finished.length >= 3) {
    const last = [0, 1, 2, 3].find((p) => !finished.includes(p));
    return endContract({ ...s, finished: [...finished, last] });
  }
  return { ...s, turn: nextActiveTrex(s, seat) };
}

export function trexPass(st, seat) {
  if (st.phase !== 'trex' || seat !== st.turn) throw new Error('not your turn');
  if (trexMoves(st, seat).length) throw new Error('must play');
  return { ...st, passes: st.passes + 1, lastMove: { seat, pass: true }, turn: nextActiveTrex(st, seat) };
}

function endContract(st) {
  let pts = st.roundPts;
  if (st.contract === 'trex') {
    pts = [0, 0, 0, 0];
    st.finished.forEach((p, i) => { pts[p] = TREX_PTS[i]; });
  }
  const scores = st.scores.map((v, i) => v + pts[i]);
  const left = st.left.filter((k) => k !== st.contract);
  const entry = { owner: st.owner, contract: st.contract, points: pts };
  let owner = st.owner, kingdomsDone = st.kingdomsDone, nextLeft = left;
  if (!left.length) {
    kingdomsDone++;
    owner = nextSeat(owner);
    nextLeft = CONTRACTS[st.variant].slice();
  }
  const over = kingdomsDone === 4;
  let winner = null;
  if (over) {
    const max = Math.max(...scores);
    winner = scores.indexOf(max);
  }
  return {
    ...st, scores, roundPts: pts, history: [...st.history, entry], lastRound: entry,
    owner, kingdomsDone, left: nextLeft, phase: over ? 'gameOver' : 'roundEnd', winner,
  };
}

export function nextContract(st, rand32 = cryptoRand32) {
  if (st.phase !== 'roundEnd') throw new Error('not ended');
  return { ...st, hands: deal(rand32), phase: 'choose', turn: st.owner, contract: null, trick: [], lastTrick: null };
}

export function actor(st) {
  if (st.phase === 'choose') return { seat: st.owner, kind: 'contract' };
  if (st.phase === 'double') return { seat: st.turn, kind: 'double' };
  if (st.phase === 'play') return { seat: st.turn, kind: 'play' };
  if (st.phase === 'trex') return { seat: st.turn, kind: 'trex' };
  return null;
}

