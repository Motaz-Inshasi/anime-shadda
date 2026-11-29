// فحص الواجهة بمتصفح حقيقي على 375px و1280px:
// 1) لوحة التركس بتختفي لما يخلص عقد التركس.
// 2) ما في نصوص/عناصر فوق بعض بالطرنيب (اللاعبين، الرسائل، ورق اللمّة، الشريط فوق).
// تشغيل: node tools/ui-check.mjs "<مسار Edge أو Chrome>" [مجلد للصور]
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const browser = process.argv[2];
const SHOTS = process.argv[3] || null;
const PORT = 5183, DBG = 9343;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const server = spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), root, String(PORT)], { stdio: 'ignore' });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shadda-ui-'));
const br = spawn(browser, ['--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });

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
  page = { send, ev };
}
const waitFor = async (expr, ms = 20000) => {
  const t = Date.now();
  while (Date.now() - t < ms) { const v = await page.ev(expr).catch(() => null); if (v) return v; await sleep(100); }
  return null;
};
const shot = async (name) => {
  if (!SHOTS) return;
  const r = await page.send('Page.captureScreenshot', { format: 'png' });
  fs.writeFileSync(path.join(SHOTS, name + '.png'), Buffer.from(r.result.data, 'base64'));
};
async function start(w, h, url) {
  await page.send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: w < 700 ? 2 : 1, mobile: w < 700 });
  await page.send('Page.navigate', { url: `http://localhost:${PORT}/${url}` });
  await sleep(1200);
  await page.ev('localStorage.clear(); true');
}

// العناصر اللي ما لازم تتداخل مع بعض (الشي الظاهر بس)
const i0msg = (mine) => { if (!mine) check('لقينا لعبة المملكة الأولى فيها إلنا', false); return mine; };

const OVERLAPS = `(() => {
  // الورقة وهي طايرة (حركة) مسموح تمرق فوق اللاعب؛ بنفحص بس الأشياء الواقفة
  const moving = (e) => e.getAnimations && e.getAnimations({ subtree: true }).some((a) => a.playState === 'running' || a.playState === 'finished' && a.effect && a.effect.getComputedTiming().fill === 'forwards');
  const vis = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return s.display !== 'none' && s.visibility !== 'hidden' && r.width > 0 && r.height > 0 && !e.closest('[hidden]') && !moving(e); };
  const items = [];
  const add = (sel, kind) => document.querySelectorAll(sel).forEach((e) => vis(e) && items.push({ e, kind, label: kind + ':' + (e.textContent || e.dataset.id || '').trim().slice(0, 18) }));
  add('.seat', 'seat'); add('.seat .bub span', 'bubble'); add('#g-panel .msg', 'msg'); add('#g-panel .btns', 'btns');
  add('#g-center .slot', 'card'); add('.bar .info', 'info'); add('.bar .scores', 'scores'); add('.bar .icon-btn', 'menu'); add('.lane', 'lane');
  const bad = [];
  const hit = (a, b) => { const r = a.getBoundingClientRect(), q = b.getBoundingClientRect(); const ix = Math.min(r.right, q.right) - Math.max(r.left, q.left); const iy = Math.min(r.bottom, q.bottom) - Math.max(r.top, q.top); return ix > 2 && iy > 2; };
  for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
    const a = items[i], b = items[j];
    if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
    if (a.kind === 'card' && b.kind === 'card') continue; // ورق اللمّة مسموح يركب على بعض شوي
    if (a.kind === 'msg' && b.kind === 'btns' || a.kind === 'btns' && b.kind === 'msg') continue;
    if (hit(a.e, b.e)) bad.push(a.label + ' × ' + b.label);
  }
  const W = innerWidth;
  document.querySelectorAll('.seat, #g-panel .msg, #g-panel .btns, .bar > *').forEach((e) => { if (!vis(e)) return; const r = e.getBoundingClientRect(); if (r.left < -1 || r.right > W + 1) bad.push('برّا الشاشة: ' + e.className + ' ' + (e.textContent || '').trim().slice(0, 18)); });
  return bad;
})()`;

const STEP = `(() => {
  const q = (s) => document.querySelector(s);
  if (q('[data-act=next]')) { q('[data-act=next]').click(); return 'next'; }
  const bids = [...document.querySelectorAll('[data-act=bid]:not([disabled])')];
  if (bids.length) { bids[bids.length - 1].click(); return 'bid'; }
  if (q('[data-act=trump]')) { q('[data-act=trump]').click(); return 'trump'; }
  if (q('[data-act=dbl]:not(.on)')) { q('[data-act=dbl]:not(.on)').click(); return 'dbl-pick'; } // بندبّل عشان نشوف شكل المدبّل
  if (q('[data-act=dbl-ok]')) { q('[data-act=dbl-ok]').click(); return 'dbl'; }
  const c = q('.hc:not([disabled])');
  if (c) { const id = c.dataset.id; c.click(); const a = q('.hc[data-id="' + id + '"]'); a && !a.disabled && a.click(); return 'card'; }
  return '';
})()`;

try {
  await open();

  // ───── 1) التركس ─────
  for (const [w, h, tag] of [[375, 812, '375'], [360, 640, '360x640'], [375, 667, '375x667'], [1280, 800, '1280']]) {
    // المملكة الأولى لِلّي معه 7♥: بنعيد لحد ما تطلع إلنا (كرسي 0) عشان نختار التركس
    let mine = false;
    for (let i = 0; i < 30 && !mine; i++) {
      await start(w, h, '?fast');
      await page.ev(`document.querySelector('[data-act=setup][data-variant=kingdoms]').click(); document.querySelector('[data-act=start]').click(); true`);
      await waitFor(`!!window.__shadda && !!window.__shadda.st()`, 5000);
      const own = await page.ev(`(() => { const s = window.__shadda.st(); return { owner: s.owner, seven: s.hands.findIndex(h => h.some(c => c.s === 'H' && c.r === 7)) }; })()`);
      if (i === 0) check(`[${tag}] صاحب المملكة الأولى هو اللي معه 7♥`, own.owner === own.seven, JSON.stringify(own));
      mine = own.owner === 0;
    }
    if (i0msg(mine)) await waitFor(`!!document.querySelector('[data-act=contract][data-v=trex]')`);
    await page.ev(`document.querySelector('[data-act=contract][data-v=trex]').click(); true`);
    const boardShown = await waitFor(`getComputedStyle(document.getElementById('g-board')).display !== 'none'`);
    check(`[${tag}] لوحة التركس ظاهرة وقت التركس`, !!boardShown);
    // نص التركس: اللوحة ما لازم تغطّي اللاعبين
    const trexProblems = new Set();
    for (let i = 0; i < 8; i++) { await page.ev(STEP); await sleep(150); (await page.ev(OVERLAPS)).forEach((p) => trexProblems.add(p)); }
    await shot(`trex-mid-${tag}`);
    check(`[${tag}] لوحة التركس ما بتغطّي حدا`, trexProblems.size === 0, [...trexProblems].slice(0, 6).join(' | '));
    // كمّل لحد ما يخلص عقد التركس
    const t0 = Date.now();
    while (Date.now() - t0 < 30000) {
      const ph = await page.ev(`window.__shadda.st().phase`);
      if (ph === 'roundEnd') break;
      await page.ev(STEP); await sleep(60);
    }
    await sleep(400);
    await shot(`trex-end-${tag}`);
    const hiddenAtEnd = await page.ev(`getComputedStyle(document.getElementById('g-board')).display === 'none'`);
    check(`[${tag}] لوحة التركس بتختفي لما يخلص العقد`, hiddenAtEnd === true);
    await page.ev(`document.querySelector('[data-act=next]').click(); true`);
    await sleep(500);
    await waitFor(`!!document.querySelector('[data-act=contract]')`, 8000);
    await page.ev(`document.querySelector('[data-act=contract][data-v=ltoosh]')?.click(); true`);
    await sleep(800);
    await shot(`trex-next-${tag}`);
    const hiddenNext = await page.ev(`getComputedStyle(document.getElementById('g-board')).display === 'none' && document.querySelectorAll('#g-board .run span').length === 0`);
    check(`[${tag}] العقد اللي بعده ما فيه بقايا لوحة التركس`, hiddenNext === true);
  }

  // ───── 1ب) كومبلكس: شارات «شو أكل» والمدبّل ما بيركبوا على شي ─────
  for (const [w, h, tag] of [[375, 812, '375'], [360, 640, '360x640'], [1280, 800, '1280']]) {
    let seen = { eat: false, dbl: false, x2: false };
    const problems = new Set();
    for (let g = 0; g < 6 && !(seen.eat && seen.dbl); g++) {
      await start(w, h, '?fast');
      await page.ev(`document.querySelector('[data-act=setup][data-variant=complex]').click(); document.querySelector('[data-act=start]').click(); true`);
      await sleep(600);
      const t0 = Date.now();
      let shotDone = false;
      while (Date.now() - t0 < 30000) {
        const ph = await page.ev(`window.__shadda.st().phase`);
        if (ph === 'roundEnd' || ph === 'gameOver' || ph === 'trex') break; // عقد التركس إله فحص لحاله
        // اختار كومبلكس إذا المملكة إلنا
        await page.ev(`(document.querySelector('[data-act=contract][data-v=complex]') || {click(){}}).click(); true`);
        await page.ev(STEP);
        await sleep(200);
        (await page.ev(OVERLAPS)).forEach((p) => problems.add(p));
        const now = await page.ev(`({ eat: !!document.querySelector('.tag.eat, .tag.dbl-eat'), dbl: !!document.querySelector('.tag.dbl, .tag.dbl-eat'), x2: !!document.querySelector('.slot .x2') })`);
        seen = { eat: seen.eat || now.eat, dbl: seen.dbl || now.dbl, x2: seen.x2 || now.x2 };
        if (!shotDone && now.dbl && now.eat) { await shot(`complex-${tag}`); shotDone = true; }
        if (now.x2 && !seen.x2shot) { await shot(`complex-x2-${tag}`); seen.x2shot = true; }
      }
    }
    check(`[${tag}] كومبلكس: شارات اللي انأكل ظاهرة`, seen.eat);
    check(`[${tag}] كومبلكس: المدبّل ظاهر عالطاولة`, seen.dbl, `(×2 باللمّة: ${seen.x2 ? 'شفناه' : 'ما صادف'})`);
    check(`[${tag}] كومبلكس: ما في شي فوق بعضه`, problems.size === 0, [...problems].slice(0, 8).join(' | '));
  }

  // ───── 2) الطرنيب: تداخل ─────
  for (const [w, h, tag] of [[375, 812, '375'], [360, 640, '360x640'], [1280, 800, '1280'], [1280, 650, '1280x650']]) {
    await start(w, h, '');
    await page.ev(`document.querySelector('[data-act=setup][data-game=tarneeb]').click(); document.querySelector('[data-act=start]').click(); true`);
    await sleep(1400);
    const problems = new Set();
    // المزايدة (فقاعات الطلب ولوحة الأزرار)
    await waitFor(`!!document.querySelector('[data-act=bid]')`, 15000);
    await sleep(300);
    (await page.ev(OVERLAPS)).forEach((p) => problems.add('مزايدة: ' + p));
    await shot(`tarneeb-bid-${tag}`);
    await page.ev(`(() => { const b = document.querySelector('[data-act=bid][data-v="7"]:not([disabled])') || document.querySelector('[data-act=bid][data-v="0"]'); b && b.click(); return true; })()`);
    // اللعب: بنفحص بعد كل خطوة لمدة شوي
    const t0 = Date.now();
    let n = 0;
    while (Date.now() - t0 < 25000) {
      await page.ev(STEP);
      await sleep(250);
      const ph = await page.ev(`window.__shadda ? window.__shadda.st().phase : document.querySelector('#g-panel')?.textContent`).catch(() => '');
      (await page.ev(OVERLAPS)).forEach((p) => problems.add(p));
      if (++n === 12) await shot(`tarneeb-play-${tag}`);
      if (ph === 'roundEnd') break;
    }
    check(`[${tag}] الطرنيب: ما في شي فوق بعضه`, problems.size === 0, [...problems].slice(0, 8).join(' | '));
  }
} catch (e) {
  console.error(e);
  ok = false;
} finally {
  server.kill();
  br.kill();
}
console.log(ok ? '\nكلّه تمام' : '\nفي فشل');
process.exit(ok ? 0 : 1);
