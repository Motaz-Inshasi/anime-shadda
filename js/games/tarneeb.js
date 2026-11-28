// منطق الطرنيب (بدون واجهة). كل دالة بتاخد حالة وبترجع حالة جديدة قابلة للحفظ JSON.
// المقاعد: 0 تحت، 1 يمين، 2 فوق، 3 يسار. الفريق أ = 0 و2، الفريق ب = 1 و3.
import { deal, removeCard, nextSeat, sameCard, SUITS } from '../core/cards.js';
import { followSuitCards, trickWinner } from '../core/tricks.js';
import { cryptoRand32 } from '../core/rng.js';

export const MIN_BID = 7;
export const MAX_BID = 13;
export const team = (seat) => seat % 2;

export function newTarneeb({ target = 41, dealer = 0 } = {}, rand32 = cryptoRand32) {
  if (![31, 41, 62].includes(target)) throw new Error('target');
  return startRound({ game: 'tarneeb', target, scores: [0, 0], dealer, roundNo: 0, history: [], winner: null }, rand32);
}

export function startRound(st, rand32 = cryptoRand32) {
  return {
    ...st,
    roundNo: st.roundNo + 1,
    phase: 'bidding',
    hands: deal(rand32),
    turn: nextSeat(st.dealer),
    bids: [],          // [{seat, bid}] (bid = 0 يعني باس)
    passed: [false, false, false, false],
    high: null,        // {seat, bid}
    trump: null,
    trick: [],
    lastTrick: null,
    tricks: [0, 0, 0, 0],
    played: [],
    redeals: (st.phase === 'bidding' ? st.redeals || 0 : 0),
  };
}

export const minNextBid = (st) => (st.high ? st.high.bid + 1 : MIN_BID);

export function legalBids(st) {
  const out = [0];
  for (let b = minNextBid(st); b <= MAX_BID; b++) out.push(b);
  return out;
}

function nextBidder(st, from) {
  let s = from;
  for (let i = 0; i < 4; i++) {
    s = nextSeat(s);
    if (!st.passed[s]) return s;
  }
  return -1;
}

export function placeBid(st, seat, bid) {
  if (st.phase !== 'bidding' || seat !== st.turn) throw new Error('not your turn');
  if (bid !== 0 && (bid < minNextBid(st) || bid > MAX_BID || !Number.isInteger(bid))) throw new Error('bad bid');
  const s = { ...st, bids: [...st.bids, { seat, bid }], passed: st.passed.slice() };
  if (bid === 0) s.passed[seat] = true;
  else s.high = { seat, bid };

  const active = s.passed.filter((p) => !p).length;
  if (s.high && (s.high.bid === MAX_BID || active === 1)) {
    return { ...s, phase: 'trump', turn: s.high.seat };
  }
  if (active === 0) {
    // الكل باس: بنعيد التوزيع من نفس الموزّع.
    return { ...startRound({ ...s, roundNo: s.roundNo - 1 }), redeals: (st.redeals || 0) + 1 };
  }
  return { ...s, turn: nextBidder(s, seat) };
}

export function chooseTrump(st, seat, suit) {
  if (st.phase !== 'trump' || seat !== st.high.seat) throw new Error('not declarer');
  if (!SUITS.includes(suit)) throw new Error('suit');
  return { ...st, phase: 'play', trump: suit, turn: seat, trick: [] };
}

export const legalPlays = (st, seat) => (st.phase === 'play' && seat === st.turn ? followSuitCards(st.hands[seat], st.trick) : []);

export function playCard(st, seat, card) {
  if (st.phase !== 'play' || seat !== st.turn) throw new Error('not your turn');
  if (!legalPlays(st, seat).some((c) => sameCard(c, card))) throw new Error('illegal card');
  const hands = st.hands.slice();
  hands[seat] = removeCard(hands[seat], card);
  const trick = [...st.trick, { seat, card }];
  const s = { ...st, hands, trick, played: [...st.played, card] };
  if (trick.length < 4) return { ...s, turn: nextSeat(seat) };

  const w = trickWinner(trick, st.trump);
  const tricks = st.tricks.slice();
  tricks[w]++;
  const done = { ...s, tricks, trick: [], lastTrick: { cards: trick, winner: w }, turn: w };
  return hands[0].length === 0 ? scoreRound(done) : done;
}

export function teamTricks(st) {
  return [st.tricks[0] + st.tricks[2], st.tricks[1] + st.tricks[3]];
}

// الحساب: الطالب إذا جاب طلبه بياخد عدد لماته والخصم صفر.
// إذا ما جابه: بينخصم منه قد ما طلب، والخصم بياخد لماته.
export function roundPoints(bidTeam, bid, tt) {
  const other = 1 - bidTeam;
  const pts = [0, 0];
  if (tt[bidTeam] >= bid) pts[bidTeam] = tt[bidTeam];
  else {
    pts[bidTeam] = -bid;
    pts[other] = tt[other];
  }
  return pts;
}

function scoreRound(st) {
  const tt = teamTricks(st);
  const bidTeam = team(st.high.seat);
  const pts = roundPoints(bidTeam, st.high.bid, tt);
  const scores = [st.scores[0] + pts[0], st.scores[1] + pts[1]];
  const entry = { round: st.roundNo, bidder: st.high.seat, bid: st.high.bid, trump: st.trump, tricks: tt, points: pts, made: tt[bidTeam] >= st.high.bid };
  let winner = null;
  const reached = [0, 1].filter((t) => scores[t] >= st.target);
  if (reached.length === 1) winner = reached[0];
  else if (reached.length === 2) winner = scores[0] === scores[1] ? bidTeam : scores[0] > scores[1] ? 0 : 1;
  return { ...st, scores, history: [...st.history, entry], phase: winner === null ? 'roundEnd' : 'gameOver', winner, lastRound: entry };
}

export function nextRound(st, rand32 = cryptoRand32) {
  if (st.phase !== 'roundEnd') throw new Error('round not ended');
  return startRound({ ...st, dealer: nextSeat(st.dealer), phase: 'next' }, rand32);
}

// مين لازم يتحرك هلق، وشو نوع الحركة.
export function actor(st) {
  if (st.phase === 'bidding') return { seat: st.turn, kind: 'bid' };
  if (st.phase === 'trump') return { seat: st.turn, kind: 'trump' };
  if (st.phase === 'play') return { seat: st.turn, kind: 'play' };
  return null;
}
