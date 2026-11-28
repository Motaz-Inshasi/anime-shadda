import { describe, it, expect } from 'vitest';
import { followSuitCards, trickWinner } from '../js/core/tricks.js';
import { C, H } from './helpers.js';

const T = (...xs) => xs.map((c, i) => ({ seat: i, card: C(c) }));

describe('اللحاق بالشكل والفايز باللمّة', () => {
  it('لازم تلحق الشكل إذا معك', () => {
    expect(followSuitCards(H('2S KH 5S AD'), T('9S'))).toEqual(H('2S 5S'));
  });
  it('إذا ما معك من الشكل بتنزل أي ورقة', () => {
    expect(followSuitCards(H('KH AD'), T('9S'))).toEqual(H('KH AD'));
  });
  it('أول ورقة: أي ورقة', () => {
    expect(followSuitCards(H('KH AD'), [])).toHaveLength(2);
  });
  it('الأعلى من الشكل الأول بيربح بدون طرنيب', () => {
    expect(trickWinner(T('9S', 'AH', 'KS', '2S'), null)).toBe(2);
  });
  it('الطرنيب بيقطع', () => {
    expect(trickWinner(T('AS', '2H', 'KS', '3H'), 'H')).toBe(3);
  });
  it('ورقة من شكل تالت ما بتربح', () => {
    expect(trickWinner(T('5S', 'AD', '4S', '3S'), 'H')).toBe(0);
  });
});
