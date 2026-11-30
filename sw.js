// Service worker: بيخزّن كل ملفات اللعبة أول مرة، وبعدها كل شي من الكاش بدون نت.
// لما تغيّر أي ملف: كبّر رقم النسخة.
const VERSION = 'shadda-v11';
const FILES = [
  './',
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './js/ui/app.js',
  './js/ui/rules.js',
  './js/cards/art.js',
  './js/core/rng.js',
  './js/core/cards.js',
  './js/core/tricks.js',
  './js/games/tarneeb.js',
  './js/games/trex.js',
  './js/games/actions.js',
  './js/net/sdp.js',
  './js/net/rtc.js',
  './js/net/qr.js',
  './js/net/signal.js',
  './vendor/qrcode.js',
  './vendor/jsQR.js',
  './js/ai/tarneebAI.js',
  './js/ai/trexAI.js',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => {
      if (hit) return hit;
      if (req.mode === 'navigate') return caches.match('./index.html');
      return fetch(req);
    }),
  );
});
