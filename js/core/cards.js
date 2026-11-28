import { shuffle, cryptoRand32 } from './rng.js';

export const SUITS = ['S', 'H', 'C', 'D'];
export const SUIT_NAME = { S: 'بستوني', H: 'كبة', C: 'سباتي', D: 'ديناري' };
export const SUIT_SYMBOL = { S: '♠', H: '♥', C: '♣', D: '♦' };
export const RANKS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14];

export const cid = (c) => c.s + c.r;
export const sameCard = (a, b) => a.s === b.s && a.r === b.r;

export function makeDeck() {
  const d = [];
  for (const s of SUITS) for (const r of RANKS) d.push({ s, r });
  return d;
}

// 4 إيدين × 13 ورقة من ورقة مخلوطة.
export function deal(rand32 = cryptoRand32) {
  const d = shuffle(makeDeck(), rand32);
  return [0, 1, 2, 3].map((p) => d.slice(p * 13, p * 13 + 13));
}

// ترتيب الإيد: حسب الشكل (بتناوب أحمر/أسود) وبعدين الرقم من الكبير.
export function sortHand(hand, first = null) {
  const order = first ? [first, ...SUITS.filter((s) => s !== first)] : SUITS;
  return hand.slice().sort((a, b) => order.indexOf(a.s) - order.indexOf(b.s) || b.r - a.r);
}

export const removeCard = (hand, card) => {
  const i = hand.findIndex((c) => sameCard(c, card));
  if (i < 0) throw new Error('card not in hand');
  return [...hand.slice(0, i), ...hand.slice(i + 1)];
};

export const nextSeat = (s) => (s + 1) % 4; // اللعب لليمين (عكس عقارب الساعة)
