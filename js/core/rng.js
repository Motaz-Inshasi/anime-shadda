// عشوائية حقيقية من crypto.getRandomValues — مش Math.random.

export function cryptoRand32() {
  const a = new Uint32Array(1);
  globalThis.crypto.getRandomValues(a);
  return a[0];
}

// رقم صحيح منتظم بين 0 و n-1 بدون انحياز (rejection sampling):
// بنرفض القيم اللي فوق أكبر مضاعف لـ n تحت 2^32.
export function randomInt(n, rand32 = cryptoRand32) {
  if (!Number.isInteger(n) || n <= 0 || n > 2 ** 32) throw new RangeError('n out of range');
  const limit = Math.floor(2 ** 32 / n) * n;
  let x;
  do x = rand32(); while (x >= limit);
  return x % n;
}

// خلط Fisher–Yates. بيرجّع نسخة جديدة وما بيغيّر الأصل.
export function shuffle(arr, rand32 = cryptoRand32) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = randomInt(i + 1, rand32);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
