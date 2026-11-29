import { describe, it, expect } from 'vitest';
import * as X from '../js/games/trex.js';
import * as AI from '../js/ai/trexAI.js';
import { seeded, C, H } from './helpers.js';
import { cid } from '../js/core/cards.js';

const start = (contract, hands, opts = {}) => {
  let s = X.newTrex({ variant: 'kingdoms', doubling: false, owner: 0, ...opts }, seeded(3));
  s = { ...s, hands };
  return X.chooseContract(s, 0, contract);
};
const playTrick = (s, cards) => {
  for (const c of cards) s = X.playCard(s, s.turn, C(c));
  return s;
};

describe('تركس: الممالك والعقود', () => {
  it('كل مملكة 5 عقود، وبس صاحب المملكة بيختار', () => {
    const s = X.newTrex({ variant: 'kingdoms' }, seeded(1));
    expect(s.left).toEqual(['ltoosh', 'banat', 'dinari', 'sheikh', 'trex']);
    expect(s.hands.map((h) => h.length)).toEqual([13, 13, 13, 13]);
    const other = (s.owner + 1) % 4;
    expect(() => X.chooseContract(s, other, 'ltoosh')).toThrow();
    expect(() => X.chooseContract(s, s.owner, 'complex')).toThrow();
    expect(X.chooseContract(s, s.owner, 'ltoosh').contract).toBe('ltoosh');
  });

  it('المملكة الأولى لِلّي معه سبعة الكبة، بالنسختين', () => {
    const seen = new Set();
    for (let i = 1; i <= 40; i++) {
      for (const variant of ['kingdoms', 'complex']) {
        const s = X.newTrex({ variant }, seeded(i));
        const holder = s.hands.findIndex((h) => h.some((c) => c.s === 'H' && c.r === 7));
        expect(s.owner).toBe(holder);
        expect(s.turn).toBe(holder);
        expect(X.actor(s)).toEqual({ seat: holder, kind: 'contract' });
        seen.add(holder);
      }
    }
    expect(seen.size).toBe(4); // مش دايمًا نفس الكرسي
  });

  it('بعد أول مملكة، المملكة بتنتقل لليمين من صاحب سبعة الكبة', () => {
    let s = X.newTrex({ variant: 'complex', doubling: false }, seeded(7));
    const first = s.owner;
    s = { ...s, left: ['trex'] };
    // خلّص آخر عقد بالمملكة
    s = X.chooseContract(s, first, 'trex');
    for (let n = 0; n < 400 && s.phase === 'trex'; n++) {
      const moves = X.trexMoves(s, s.turn);
      s = moves.length ? X.trexPlay(s, s.turn, moves[0]) : X.trexPass(s, s.turn);
    }
    expect(s.phase).toBe('roundEnd');
    expect(s.owner).toBe((first + 1) % 4);
    expect(X.nextContract(s, seeded(8)).owner).toBe((first + 1) % 4); // التوزيعة الجديدة ما بتغيّر صاحب المملكة
  });

  it('كومبلكس: عقدين بس بكل مملكة', () => {
    expect(X.newTrex({ variant: 'complex' }).left).toEqual(['complex', 'trex']);
  });

  it('لطوش: كل لمّة -15', () => {
    let s = start('ltoosh', [H('AS 2H'), H('2S 3H'), H('3S 4H'), H('4S 5H')]);
    s = playTrick(s, ['AS', '2S', '3S', '4S']);
    expect(s.roundPts).toEqual([-15, 0, 0, 0]);
  });

  it('بنات: كل بنت -25، والعقد بيخلص لما يطلعوا الأربعة', () => {
    let s = start('banat', [H('AS AH AD AC 2C'), H('QS QH QD QC 3C'), H('2S 2H 2D 4C 5C'), H('3S 3H 3D 6C 7C')]);
    for (const x of ['S', 'H', 'D', 'C']) {
      const lo = x === 'C' ? ['4C', '6C'] : [`2${x}`, `3${x}`];
      s = playTrick(s, [`A${x}`, `Q${x}`, ...lo]);
    }
    expect(s.phase).toBe('roundEnd');
    expect(s.scores).toEqual([-100, 0, 0, 0]);
  });

  it('ديناري: كل ديناري -10', () => {
    let s = start('dinari', [H('AD 2S'), H('2D 3S'), H('3D 4S'), H('4D 5S')]);
    s = playTrick(s, ['AD', '2D', '3D', '4D']);
    expect(s.roundPts).toEqual([-40, 0, 0, 0]);
  });

  it('شيخ الكبة: -75 والعقد بيخلص فورًا', () => {
    let s = start('sheikh', [H('AH 2S 3S'), H('KH 4S 5S'), H('2H 6S 7S'), H('3H 8S 9S')]);
    s = playTrick(s, ['AH', 'KH', '2H', '3H']);
    expect(s.phase).toBe('roundEnd');
    expect(s.scores).toEqual([-75, 0, 0, 0]);
  });

  it('شيخ الكبة: إذا ما معك من الشكل ومعك الشيخ لازم تنزله', () => {
    let s = start('sheikh', [H('AS 2C'), H('KH 4D'), H('2S 6C'), H('3S 8C')]);
    s = X.playCard(s, 0, C('AS'));
    expect(X.legalPlays(s, 1).map(cid)).toEqual(['H13']);
    expect(() => X.playCard(s, 1, C('4D'))).toThrow();
  });

  it('كومبلكس: كل العقوبات مع بعض بلمّة وحدة', () => {
    let s = start('complex', [H('AH 2S'), H('KH 3S'), H('QH 4S'), H('QD 5S')], { variant: 'complex' });
    s = playTrick(s, ['AH', 'KH', 'QH', 'QD']);
    // لمّة -15، شيخ -75، بنتين -50، ديناري واحد -10
    expect(s.roundPts).toEqual([-150, 0, 0, 0]);
  });

  it('مجموع النقاط بكل مملكة بدون دبل = صفر', () => {
    expect(13 * -15 + 4 * -25 + 13 * -10 - 75 + 200 + 150 + 100 + 50).toBe(0);
  });
});

describe('تركس: شو أكل كل واحد', () => {
  it('ديناري: كم ديناري أكل كل لاعب', () => {
    let s = start('dinari', [H('AD 2S'), H('3D 3S'), H('4D 4S'), H('5D 5S')]);
    s = playTrick(s, ['AD', '3D', '4D', '5D']);
    expect([0, 1, 2, 3].map((p) => X.eaten(s, p).diamonds)).toEqual([4, 0, 0, 0]);
    expect(X.eaten(s, 0).tricks).toBe(1);
  });

  it('كومبلكس: لمّات وديناري وبنات وشيخ', () => {
    let s = start('complex', [H('AH 2S'), H('KH 3S'), H('QH 4S'), H('2H 5S')], { variant: 'complex' });
    s = playTrick(s, ['AH', 'KH', 'QH', '2H']);
    const e = X.eaten(s, 0);
    expect(e).toMatchObject({ tricks: 1, diamonds: 0, queens: 1, king: true, doubled: [] });
    expect(X.eaten(s, 1)).toMatchObject({ tricks: 0, queens: 0, king: false });
  });

  it('بنات: الديناري ما بينحسب', () => {
    let s = start('banat', [H('AD 2S'), H('QD 3S'), H('4D 4S'), H('5D 5S')]);
    s = playTrick(s, ['AD', 'QD', '4D', '5D']);
    expect(X.eaten(s, 0)).toMatchObject({ diamonds: 0, queens: 1, king: false });
  });
});

describe('تركس: الدبل', () => {
  it('بنت مدبّلة أكلها غيره: الآكل -50 والمدبّل +25', () => {
    let s = start('banat', [H('AS 2H'), H('QS 3H'), H('2S 4H'), H('3S 5H')], { doubling: true });
    expect(s.phase).toBe('double');
    expect(s.turn).toBe(1);
    s = X.declareDoubles(s, 1, [C('QS')]);
    expect(s.phase).toBe('play');
    s = playTrick(s, ['AS', 'QS', '2S', '3S']);
    expect(s.roundPts).toEqual([-50, 25, 0, 0]);
  });

  it('شيخ مدبّل أكله غيره: الآكل -150 والمدبّل +75', () => {
    let s = start('sheikh', [H('AH 2S'), H('KH 3S'), H('2H 4S'), H('3H 5S')], { doubling: true });
    s = X.declareDoubles(s, 1, [C('KH')]);
    s = playTrick(s, ['AH', 'KH', '2H', '3H']);
    expect(s.scores).toEqual([-150, 75, 0, 0]);
  });

  it('المدبّل إذا أكل ورقته: -50 عليه وما حدا بياخد شي', () => {
    let s = start('banat', [H('2S 2H'), H('QS 3H'), H('3S 4H'), H('4S 5H')], { doubling: true });
    s = X.declareDoubles(s, 1, [C('QS')]);
    s = playTrick(s, ['2S', 'QS', '3S', '4S']);
    expect(s.roundPts).toEqual([0, -50, 0, 0]);
  });

  it('المدبّل مكشوف قدّام صاحبه لحد ما ينلعب، وبعدها بيبيّن عند اللي أكله', () => {
    let s = start('banat', [H('AS 2H'), H('QS 3H'), H('2S 4H'), H('3S 5H')], { doubling: true });
    s = X.declareDoubles(s, 1, [C('QS')]);
    expect(X.openDoubles(s, 1).map(cid)).toEqual([cid(C('QS'))]);
    expect(X.openDoubles(s, 0)).toEqual([]);
    s = playTrick(s, ['AS']);
    expect(X.openDoubles(s, 1).map(cid)).toEqual([cid(C('QS'))]);
    s = playTrick(s, ['QS']); // نزلت باللمّة: مش بإيده
    expect(X.openDoubles(s, 1)).toEqual([]);
    expect(X.doubledCard(s, C('QS'))).toBe(true);
    expect(X.doubledCard(s, C('2S'))).toBe(false);
    s = playTrick(s, ['2S', '3S']);
    const e = X.eaten(s, 0);
    expect(e.queens).toBe(1);
    expect(e.doubled.map(cid)).toEqual([cid(C('QS'))]);
    expect(X.eaten(s, 1).doubled).toEqual([]);
  });

  it('ما بتقدر تدبّل ورقة مش معك', () => {
    const s = start('banat', [H('AS 2H'), H('QS 3H'), H('2S 4H'), H('3S 5H')], { doubling: true });
    expect(() => X.declareDoubles(s, 1, [C('QH')])).toThrow();
  });
});

describe('تركس: التنزيل من الشب', () => {
  it('أول ورقة بأي شكل لازم تكون J، وبعدين فوق وتحت بالتسلسل', () => {
    let s = start('trex', [H('JS 10S QH'), H('QS 9S 2H'), H('JH KS 3H'), H('8S AS 4H')]);
    expect(X.trexMoves(s, 0).map(cid)).toEqual(['S11']);
    s = X.trexPlay(s, 0, C('JS'));
    expect(X.trexMoves(s, 1).map(cid)).toEqual(['S12']);
    s = X.trexPlay(s, 1, C('QS'));
    expect(X.trexMoves(s, 2).map(cid).sort()).toEqual(['H11', 'S13']);
  });

  it('ما بتقدر تمرّق إذا معك حركة، وبتمرّق إذا ما معك', () => {
    let s = start('trex', [H('JS 10S'), H('2H 3H'), H('JH 4H'), H('QS AS')]);
    expect(() => X.trexPass(s, 0)).toThrow();
    s = X.trexPlay(s, 0, C('JS'));
    s = X.trexPass(s, 1);
    expect(s.turn).toBe(2);
  });

  it('أول واحد بيخلص +200، تاني +150، تالت +100، الأخير +50', () => {
    let s = start('trex', [H('JS'), H('QS'), H('KS'), H('AS')]);
    for (const c of ['JS', 'QS', 'KS']) s = X.trexPlay(s, s.turn, C(c));
    expect(s.phase).toBe('roundEnd');
    expect(s.scores).toEqual([200, 150, 100, 50]);
  });
});

function playFull(variant, doubling, seed) {
  const r = seeded(seed);
  let s = X.newTrex({ variant, doubling, owner: 0 }, r);
  let guard = 0;
  while (s.phase !== 'gameOver' && guard++ < 50000) {
    if (s.phase === 'roundEnd') { s = X.nextContract(s, r); continue; }
    const a = X.actor(s);
    if (a.kind === 'contract') s = X.chooseContract(s, a.seat, AI.aiContract(s, a.seat));
    else if (a.kind === 'double') s = X.declareDoubles(s, a.seat, AI.aiDoubles(s, a.seat));
    else if (a.kind === 'play') {
      const c = AI.aiPlay(s, a.seat);
      expect(X.legalPlays(s, a.seat).some((x) => cid(x) === cid(c))).toBe(true);
      s = X.playCard(s, a.seat, c);
    } else {
      const c = AI.aiTrex(s, a.seat);
      s = c ? X.trexPlay(s, a.seat, c) : X.trexPass(s, a.seat);
    }
  }
  return s;
}

describe('تركس: لعبة كاملة بين 4 كمبيوتر', () => {
  it('ممالك بدون دبل: 20 عقد، كل مالك لعب الخمسة، ومجموع النقاط صفر', () => {
    const s = playFull('kingdoms', false, 11);
    expect(s.phase).toBe('gameOver');
    expect(s.history).toHaveLength(20);
    expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0);
    for (const owner of [0, 1, 2, 3]) {
      expect(s.history.filter((h) => h.owner === owner).map((h) => h.contract).sort()).toEqual(['banat', 'dinari', 'ltoosh', 'sheikh', 'trex']);
    }
  });
  it('ممالك مع دبل بتخلص', () => {
    const s = playFull('kingdoms', true, 12);
    expect(s.phase).toBe('gameOver');
    expect([0, 1, 2, 3]).toContain(s.winner);
  });
  it('كومبلكس: 8 عقود ومجموعهم صفر بدون دبل', () => {
    const s = playFull('complex', false, 13);
    expect(s.history).toHaveLength(8);
    expect(s.scores.reduce((a, b) => a + b, 0)).toBe(0);
  });
});
