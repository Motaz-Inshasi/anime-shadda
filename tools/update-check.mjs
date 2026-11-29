// فحص التحديث التلقائي بمتصفح حقيقي: بننسخ اللعبة لمجلد مؤقت، بنفتحها، بعدين بنغيّر النسخة
// (كأنه نزل تحديث) وبنتأكد:
// 1) أول تنزيل للعبة ما بيعمل تحديث ولا بيطلّع شريط.
// 2) عالرئيسية: التحديث بيصير لحاله.
// 3) بنص لعبة: ما بنقطع اللعبة، بيطلع شريط «حدّث» وزر بالقائمة، والكبسة بتحدّث.
// تشغيل: node tools/update-check.mjs "<مسار Edge أو Chrome>" [صورة.png]
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const browser = process.argv[2];
const SHOT = process.argv[3] || null; // صورة للشريط (اختياري)
const PORT = 5184, DBG = 9344;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const site = fs.mkdtempSync(path.join(os.tmpdir(), 'shadda-site-'));
fs.cpSync(root, site, { recursive: true, filter: (p) => !/[\\/](\.git|node_modules|tests|tools)([\\/]|$)/.test(p.slice(root.length)) });
const swPath = path.join(site, 'sw.js');
const sw0 = fs.readFileSync(swPath, 'utf8');
let ver = 0;
const bump = () => { ver++; fs.writeFileSync(swPath, sw0.replace(/const VERSION = '([^']+)'/, `const VERSION = '$1-t${ver}'`)); };

const server = spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), site, String(PORT)], { stdio: 'ignore' });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shadda-upd-'));
const br = spawn(browser, ['--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });

let ok = true;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!cond) ok = false; };

let page;
async function open() {
  let list = null;
  for (let i = 0; i < 20 && !list; i++) { await sleep(500); list = await fetch(`http://127.0.0.1:${DBG}/json/list`).then((r) => r.json(), () => null); }
  const ws = new WebSocket(list.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  ws.addEventListener('message', (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval');
    return r.result?.result?.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 375, height: 812, deviceScaleFactor: 2, mobile: true });
  page = { send, ev };
}
const waitFor = async (expr, ms = 15000) => {
  const t = Date.now();
  while (Date.now() - t < ms) { const v = await page.ev(expr).catch(() => null); if (v) return v; await sleep(150); }
  return null;
};
// علامة بالصفحة: إذا انمسحت يعني الصفحة انعملها تحميل من جديد
const mark = () => page.ev('window.__mark = 1; true');
const reloaded = () => page.ev('window.__mark !== 1').catch(() => true);
const cacheName = () => page.ev('caches.keys().then(k => k.join(","))');
const pushUpdate = async () => { bump(); await page.ev('navigator.serviceWorker.getRegistration().then(r => r.update()).then(() => true)'); };

try {
  await open();
  bump();
  await page.send('Page.navigate', { url: `http://localhost:${PORT}/` });
  await waitFor('!!navigator.serviceWorker.controller');
  await mark();
  await sleep(1500);
  check('أول تنزيل: ما في تحديث ولا شريط', !(await reloaded()) && !(await page.ev('!!document.getElementById("upd")')));

  // 2) عالرئيسية
  await pushUpdate();
  const r1 = await waitFor(`window.__mark !== 1 && caches.keys().then(k => k.length === 1 && k[0].endsWith('-t${ver}'))`);
  check('عالرئيسية: تحديث لحاله', !!r1, await cacheName().catch(() => ''));

  // 3) بنص لعبة
  await waitFor('!!document.querySelector("[data-act=setup][data-game=tarneeb]")');
  await page.ev(`localStorage.clear(); document.querySelector('[data-act=setup][data-game=tarneeb]').click(); document.querySelector('[data-act=start]').click(); true`);
  await waitFor('!!document.getElementById("g-table")');
  await mark();
  await pushUpdate();
  const bar = await waitFor('!!document.getElementById("upd")');
  check('بنص لعبة: طلع شريط «في نسخة جديدة»', !!bar);
  if (SHOT) { await sleep(600); const r = await page.send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(SHOT, Buffer.from(r.result.data, 'base64')); }
  check('بنص لعبة: اللعبة ما انقطعت', !(await reloaded()) && await page.ev('!!document.getElementById("g-table")'));
  await page.ev(`document.querySelector('#upd .x').click(); document.querySelector('[data-act=menu]').click(); true`);
  await sleep(200);
  check('بعد ما سكّرت الشريط: زر التحديث بالقائمة', await page.ev('!!document.querySelector("[data-act=update]")'));
  await page.ev(`document.querySelector('[data-act=update]').click(); true`);
  const r2 = await waitFor(`window.__mark !== 1 && !!document.querySelector('[data-act=resume]')`);
  check('كبسة «حدّث» حدّثت، واللعبة لسا محفوظة', !!r2);
  check('ما في شريط بعد التحديث', !(await page.ev('!!document.getElementById("upd")')));
} catch (e) {
  console.error(e);
  ok = false;
} finally {
  server.kill();
  br.kill();
}
console.log(ok ? '\nكلّه تمام' : '\nفي فشل');
process.exit(ok ? 0 : 1);
