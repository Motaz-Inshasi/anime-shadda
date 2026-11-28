// فحص الأوفلاين بمتصفح حقيقي (Edge/Chrome headless عبر DevTools):
// 1) بنشغّل سيرفر، بنفتح اللعبة مرة، بنستنّى الـ service worker يخزّن.
// 2) بنطفي السيرفر + بنقطع النت، بنعمل reload، وبنبلش لعبة طرنيب.
// 3) بنتأكد إنه ولا طلب راح لأي دومين برّا.
// تشغيل: node tools/offline-check.mjs "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe" [رابط منشور]
// إذا أعطيته رابط منشور (مثلًا GitHub Pages) بيفحصه هو، وبيقطع النت بالمتصفح بدل ما يطفي سيرفر.
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const browser = process.argv[2];
const PORT = 5181, DBG = 9339;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const LIVE = process.argv[3] || null;
const BASE = LIVE || `http://localhost:${PORT}/`;
const ORIGIN = new URL(BASE).origin;
const server = LIVE ? { kill() {} } : spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), root, String(PORT)], { stdio: 'ignore' });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shadda-'));
const br = spawn(browser, ['--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });

let ok = true;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!cond) ok = false; };

try {
  await sleep(2500);
  const targets = await (await fetch(`http://127.0.0.1:${DBG}/json/list`)).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  const urls = [];
  ws.addEventListener('message', (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Network.requestWillBeSent') urls.push(msg.params.request.url);
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const evaluate = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.result?.value;

  await send('Page.enable'); await send('Runtime.enable'); await send('Network.enable');
  await send('Page.navigate', { url: BASE });
  await sleep(LIVE ? 6000 : 3000);
  const ready = await evaluate(`navigator.serviceWorker.ready.then(async () => ({ ctrl: !!navigator.serviceWorker.controller, caches: await caches.keys(), n: (await (await caches.open((await caches.keys())[0])).keys()).length }))`);
  const expected = (fs.readFileSync(path.join(root, 'sw.js'), 'utf8').match(/^\s*'\.\/[^']*',?$/gm) || []).length;
  check('service worker شغّال وخزّن الملفات', ready && ready.n === expected, `${JSON.stringify(ready)} expected=${expected}`);

  // اقطع: طفّي السيرفر وفعّل وضع الأوفلاين
  server.kill();
  await sleep(500);
  if (!LIVE) {
    const down = await fetch(`http://localhost:${PORT}/`).then(() => false, () => true);
    check('السيرفر مطفي فعلًا', down);
  }
  await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });

  await send('Page.reload', { ignoreCache: false });
  await sleep(2500);
  const title = await evaluate('document.querySelector("h1")?.textContent');
  check('الصفحة فتحت بدون نت', title === 'شدّة', String(title));
  const hand = await evaluate(`(async () => {
    document.querySelector('[data-act=setup][data-game=tarneeb]').click();
    document.querySelector('[data-act=start]').click();
    await new Promise(r => setTimeout(r, 900));
    return document.querySelectorAll('#g-hand .hc img').length;
  })()`);
  check('لعبة طرنيب بلشت بدون نت (13 ورقة بالإيد)', hand === 13, String(hand));
  const imgsOk = await evaluate(`[...document.querySelectorAll('#g-hand .hc img')].every(i => i.complete && i.naturalWidth > 0)`);
  check('صور الورق ظاهرة', imgsOk === true);

  const external = urls.filter((u) => /^(https?|wss?):/.test(u) && !u.startsWith(ORIGIN));
  check('ولا طلب لأي دومين برّا', external.length === 0, external.join(' '));
  ws.close();
} catch (e) {
  console.error(e);
  ok = false;
} finally {
  server.kill();
  br.kill();
}
console.log(ok ? '\nكلّه تمام' : '\nفي فشل');
process.exit(ok ? 0 : 1);
