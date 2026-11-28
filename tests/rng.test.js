import { describe, it, expect } from 'vitest';
import { randomInt, shuffle, cryptoRand32 } from '../js/core/rng.js';
import { deal, makeDeck, cid } from '../js/core/cards.js';

describe('العشوائية والخلط', () => {
  it('randomInt ضمن المدى ومن crypto', () => {
    for (let i = 0; i < 2000; i++) {
      const v = randomInt(7);
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(7);
    }
    expect(typeof cryptoRand32()).toBe('number');
  });

  it('rejection sampling بيرفض القيم اللي بتعمل انحياز', () => {
    // n=3: الحد = 4294967295، فالقيمة 4294967295 لازم تنرفض
    const seq = [4294967295, 4294967295, 5];
    let i = 0;
    const r = () => seq[i++];
    expect(randomInt(3, r)).toBe(5 % 3);
    expect(i).toBe(3);
  });

  it('الخلط ما بيضيّع ولا بيكرر ورق، وما بيغيّر الأصل', () => {
    const d = makeDeck();
    const s = shuffle(d);
    expect(s).toHaveLength(52);
    expect(new Set(s.map(cid)).size).toBe(52);
    expect(d.map(cid).join()).toBe(makeDeck().map(cid).join());
  });

  it('التوزيع: 4 إيدين × 13 بدون تكرار', () => {
    const h = deal();
    expect(h.map((x) => x.length)).toEqual([13, 13, 13, 13]);
    expect(new Set(h.flat().map(cid)).size).toBe(52);
  });

  it('اختبار إحصائي: كل ترتيبات 4 عناصر (24) بتطلع بنفس النسبة تقريبًا (كاي تربيع)', () => {
    const N = 48000, counts = new Map();
    for (let i = 0; i < N; i++) {
      const k = shuffle([0, 1, 2, 3]).join('');
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    expect(counts.size).toBe(24);
    const e = N / 24;
    let chi = 0;
    for (const v of counts.values()) chi += (v - e) ** 2 / e;
    expect(chi).toBeLessThan(49.7); // df=23, p=0.001
  });

  it('اختبار إحصائي: الآص بستوني بيوصل لأي لاعب وأي مكان بنفس الاحتمال', () => {
    const N = 26000, pos = new Array(52).fill(0);
    const deck = makeDeck();
    for (let i = 0; i < N; i++) pos[shuffle(deck).findIndex((c) => c.s === 'S' && c.r === 14)]++;
    const e = N / 52;
    const chi = pos.reduce((a, v) => a + (v - e) ** 2 / e, 0);
    expect(chi).toBeLessThan(86.7); // df=51, p=0.001
  });
});
