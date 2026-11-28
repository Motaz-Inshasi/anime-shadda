// مولّد ثابت للاختبارات بس (عشان النتائج تتكرر). اللعبة نفسها بتستخدم crypto.
export function seeded(seed = 1) {
  let x = seed >>> 0 || 1;
  return () => {
    x ^= x << 13; x >>>= 0;
    x ^= x >>> 17;
    x ^= x << 5; x >>>= 0;
    return x;
  };
}
export const C = (str) => {
  const m = str.match(/^(10|[2-9JQKA])([SHCD])$/);
  const r = { J: 11, Q: 12, K: 13, A: 14 }[m[1]] || Number(m[1]);
  return { s: m[2], r };
};
export const H = (s) => s.split(' ').map(C);
