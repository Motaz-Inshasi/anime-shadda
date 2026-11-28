import { describe, it, expect } from 'vitest';
import * as T from '../js/games/tarneeb.js';
import * as AI from '../js/ai/tarneebAI.js';
import { seeded, C, H } from './helpers.js';
import { cid } from '../js/core/cards.js';

const fresh = (seed = 7, opts = {}) => T.newTarneeb({ target: 31, dealer: 3, ...opts }, seeded(seed));

describe('طرنيب: المزايدة', () => {
  it('بتبلش من يمين الموزّع، والحد الأدنى 7', () => {
    const s = fresh();
    expect(s.turn).toBe(0);
    expect(T.legalBids(s)).toEqual([0, 7, 8, 9, 10, 11, 12, 13]);
    expect(() => T.placeBid(s, 0, 6)).toThrow();
    expect(() => T.placeBid(s, 1, 7)).toThrow(); // مش دوره
  });

  it('لازم تزيد على أعلى طلب، واللي بيقول باس بيطلع', () => {
    let s = fresh();
    s = T.placeBid(s, 0, 8);
    expect(() => T.placeBid(s, 1, 8)).toThrow();
    s = T.placeBid(s, 1, 9);
    s = T.placeBid(s, 2, 0);
    s = T.placeBid(s, 3, 0);
    expect(s.turn).toBe(0);
    s = T.placeBid(s, 0, 10);
    expect(s.turn).toBe(1); // 2 و3 طلعوا
    s = T.placeBid(s, 1, 0);
    expect(s.phase).toBe('trump');
    expect(s.high).toEqual({ seat: 0, bid: 10 });
  });

  it('طلب 13 بيسكّر المزايدة فورًا', () => {
    const s = T.placeBid(fresh(), 0, 13);
    expect(s.phase).toBe('trump');
    expect(s.turn).toBe(0);
  });

  it('الكل باس: بنعيد التوزيع من نفس الموزّع', () => {
    let s = fresh();
    const before = s.hands[0].map(cid).join();
    for (const p of [0, 1, 2, 3]) s = T.placeBid(s, p, 0);
    expect(s.phase).toBe('bidding');
    expect(s.dealer).toBe(3);
    expect(s.redeals).toBe(1);
    expect(s.roundNo).toBe(1);
    expect(s.hands[0].map(cid).join()).not.toBe(before);
  });

  it('بس الطالب بيختار الطرنيب', () => {
    let s = T.placeBid(fresh(), 0, 13);
    expect(() => T.chooseTrump(s, 1, 'H')).toThrow();
    s = T.chooseTrump(s, 0, 'H');
    expect(s.phase).toBe('play');
    expect(s.turn).toBe(0);
  });
});

describe('طرنيب: اللعب', () => {
  it('ما بتقدر تنزل ورقة من شكل تاني إذا معك من الشكل', () => {
    let s = T.chooseTrump(T.placeBid(fresh(), 0, 13), 0, 'H');
    s = { ...s, hands: [H('AS 2S'), H('3S KD'), H('4S 5D'), H('6S 7D')] };
    s = T.playCard(s, 0, C('2S'));
    expect(T.legalPlays(s, 1).map(cid)).toEqual(['S3']);
    expect(() => T.playCard(s, 1, C('KD'))).toThrow('illegal');
  });

  it('الفايز باللمّة بيفتح اللي بعدها', () => {
    let s = T.chooseTrump(T.placeBid(fresh(), 0, 13), 0, 'H');
    s = { ...s, hands: [H('2S 9C'), H('3S 9D'), H('2H 8D'), H('6S 7D')] };
    for (const [p, c] of [[0, '2S'], [1, '3S'], [2, '2H'], [3, '6S']]) s = T.playCard(s, p, C(c));
    expect(s.lastTrick.winner).toBe(2);
    expect(s.turn).toBe(2);
    expect(s.tricks).toEqual([0, 0, 1, 0]);
  });
});

describe('طرنيب: الحساب', () => {
  it('الطالب جاب طلبه: بياخد لماته والخصم صفر', () => {
    expect(T.roundPoints(0, 8, [9, 4])).toEqual([9, 0]);
  });
  it('الطالب ما جابه: بينخصم الطلب والخصم بياخد لماته', () => {
    expect(T.roundPoints(1, 10, [5, 8])).toEqual([5, -10]);
  });
  it('الأهداف المسموحة 31 و62 (و41)', () => {
    expect(() => T.newTarneeb({ target: 50 })).toThrow();
    expect(T.newTarneeb({ target: 62 }).target).toBe(62);
  });
});

function playFull(target, seed) {
  const r = seeded(seed);
  let s = T.newTarneeb({ target, dealer: 0 }, r);
  let guard = 0;
  while (s.phase !== 'gameOver' && guard++ < 20000) {
    if (s.phase === 'roundEnd') {
      const tt = T.teamTricks(s);
      expect(tt[0] + tt[1]).toBe(13);
      s = T.nextRound(s, r);
      continue;
    }
    const a = T.actor(s);
    if (a.kind === 'bid') s = T.placeBid(s, a.seat, AI.aiBid(s, a.seat));
    else if (a.kind === 'trump') s = T.chooseTrump(s, a.seat, AI.aiTrump(s, a.seat));
    else {
      const c = AI.aiPlay(s, a.seat);
      expect(T.legalPlays(s, a.seat).some((x) => cid(x) === cid(c))).toBe(true);
      s = T.playCard(s, a.seat, c);
    }
  }
  return s;
}

describe('طرنيب: لعبة كاملة بين 4 كمبيوتر', () => {
  for (const [target, seed] of [[31, 1], [31, 2], [62, 3], [62, 4]]) {
    it(`بتخلص على ${target} (بذرة ${seed})`, () => {
      const s = playFull(target, seed);
      expect(s.phase).toBe('gameOver');
      expect([0, 1]).toContain(s.winner);
      expect(s.scores[s.winner]).toBeGreaterThanOrEqual(target);
    });
  }
});

describe('طرنيب: ذكاء الكمبيوتر', () => {
  it('إيد قوية بتطلب، وإيد ضعيفة بتقول باس', () => {
    const s = fresh();
    const strong = { ...s, hands: [H('AS KS QS JS 10S 9S AH KH AD KD AC 2C 3C'), [], [], []] };
    const weak = { ...s, hands: [H('2S 3S 4H 5H 6H 7D 8D 2D 3C 4C 5C 6C 7C'), [], [], []] };
    expect(AI.aiBid(strong, 0)).toBeGreaterThanOrEqual(9);
    expect(AI.aiBid(weak, 0)).toBe(0);
    expect(AI.aiTrump(strong, 0)).toBe('S');
  });

  it('الشريك رابح بآخر ورقة: بنزّل أوطى ورقة', () => {
    let s = T.chooseTrump(T.placeBid(fresh(), 0, 13), 0, 'H');
    s = { ...s, turn: 3, trick: [{ seat: 0, card: C('9S') }, { seat: 1, card: C('KS') }, { seat: 2, card: C('2S') }], hands: [[], [], [], H('AS 3S 7S')] };
    expect(cid(AI.aiPlay(s, 3))).toBe('S3');
  });
});
