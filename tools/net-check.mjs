// فحص اللعب مع الأصحاب بمتصفح حقيقي: صفحتين (صاحب غرفة + ضيف) بيوصلوا ببعض WebRTC
// عن طريق نسخ/لصق الكود (بدل الكاميرا)، وبيلعبوا طرنيب كاملة. ولا سيرفر وسيط.
// تشغيل: node tools/net-check.mjs "<مسار Edge أو Chrome>" [tarneeb|kingdoms|complex] [qr|code]
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs';

const browser = process.argv[2];
const GAME = process.argv[3] || 'tarneeb';
const JOIN = process.argv[4] || 'qr'; // qr: نسخ/لصق الكود — code: رقم الغرفة (بيحتاج نت للموزّع)
const GS = JOIN === 'qr' ? 2 : 1; // كرسي الضيف (برقم الغرفة بيقعد عأول كرسي فاضي)
const SETUP_SEL = GAME === 'tarneeb' ? '[data-act=net-setup][data-game=tarneeb]' : `[data-act=net-setup][data-variant=${GAME}]`;
const PORT = 5182, DBG = 9341;
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const BASE = `http://localhost:${PORT}/?fast`;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const server = spawn(process.execPath, [path.join(root, 'tools/serve.mjs'), root, String(PORT)], { stdio: 'ignore' });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'shadda-net-'));
const br = spawn(browser, ['--headless=new', `--remote-debugging-port=${DBG}`, `--user-data-dir=${profile}`, '--no-first-run',
  '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', 'about:blank'], { stdio: 'ignore' });

let ok = true;
const check = (name, cond, extra = '') => { console.log(`${cond ? 'PASS' : 'FAIL'}  ${name} ${extra}`); if (!cond) ok = false; };

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => ws.addEventListener('open', r));
  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.addEventListener('message', (m) => {
    const msg = JSON.parse(m.data);
    if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg); pending.delete(msg.id); }
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || 'exception');
  });
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || 'eval error');
    return r.result?.result?.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setFocusEmulationEnabled', { enabled: true });
  return { ws, send, ev, errors };
}

const waitFor = async (page, expr, ms = 20000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const v = await page.ev(expr).catch(() => null);
    if (v) return v;
    await sleep(150);
  }
  return null;
};

const AUTOPLAY = `(() => { window.__iv = setInterval(() => {
  const q = (s) => document.querySelector(s);
  if (q('[data-act=next]')) { q('[data-act=next]').click(); return; }
  const bids = [...document.querySelectorAll('[data-act=bid]:not([disabled])')];
  if (bids.length) { (Math.random() < 0.4 ? bids[0] : bids[bids.length - 1]).click(); return; }
  if (q('[data-act=trump]')) { q('[data-act=trump]').click(); return; }
  const ks = [...document.querySelectorAll('[data-act=contract]')];
  if (ks.length) { ks[Math.floor(Math.random() * ks.length)].click(); return; }
  if (q('[data-act=dbl]') && Math.random() < 0.5) q('[data-act=dbl]').click();
  if (q('[data-act=dbl-ok]')) { q('[data-act=dbl-ok]').click(); return; }
  const cards = [...document.querySelectorAll('.hc:not([disabled])')];
  // نفس الورقة مرتين بنفس اللحظة (اختيار ثم تنزيل)، عشان تبطيء صفحات الخلفية ما يلخبط الاختبار
  if (cards.length) { const c = cards[Math.floor(Math.random() * cards.length)]; const id = c.dataset.id; c.click();
    const again = document.querySelector('.hc[data-id="' + id + '"]'); again && !again.disabled && again.click(); }
}, 120); return true; })()`;

try {
  let list = null;
  for (let i = 0; i < 20 && !list; i++) {
    await sleep(500);
    list = await fetch(`http://127.0.0.1:${DBG}/json/list`).then((r) => r.json(), () => null);
  }
  const t1 = list.find((t) => t.type === 'page');
  const t2 = await (await fetch(`http://127.0.0.1:${DBG}/json/new?about:blank`, { method: 'PUT' })).json();
  const A = await connect(t1.webSocketDebuggerUrl);
  const B = await connect(t2.webSocketDebuggerUrl);
  await A.send('Page.navigate', { url: BASE });
  await B.send('Page.navigate', { url: BASE });
  await sleep(1500);

  // صاحب الغرفة اسمه سامي. بالـ QR بيضيف ضيف على كرسي الشريك، وبالرقم الضيف بيقعد عأول كرسي فاضي
  await A.ev(`document.querySelector('[data-act=net]').click(); document.querySelector('${SETUP_SEL}').click();
    document.getElementById('my-name').value = 'سامي'; document.querySelector('[data-act=net-open]').click();
    true`);
  if (JOIN === 'qr') {
  await A.ev(`document.querySelector('[data-act=invite][data-seat="2"]').click(); true`);
  const offer = await waitFor(A, `document.querySelector('.code-text')?.value`);
  check('صاحب الغرفة طلّع كود', !!offer && offer.startsWith('SH1.o.'), `(${offer ? offer.length : 0} حرف)`);

  // الضيف: بيلصق الكود وبيطلّع كود الرد
  await B.ev(`document.querySelector('[data-act=net]').click(); document.querySelector('[data-act=net-join]').click(); document.querySelector('[data-act=join-scan]').click(); true`);
  await waitFor(B, `!!document.getElementById('paste')`);
  await B.ev(`document.getElementById('my-name').value = 'رامي'; document.getElementById('paste').value = ${JSON.stringify(offer)}; document.querySelector('[data-act=paste-ok]').click(); true`);
  const answer = await waitFor(B, `document.querySelector('.code-text')?.value`);
  check('الضيف طلّع كود رد', !!answer && answer.startsWith('SH1.a.'), `(${answer ? answer.length : 0} حرف)`);

  // صاحب الغرفة بيلصق الرد
  await A.ev(`document.querySelector('[data-act=inv-scan]').click(); true`);
  await waitFor(A, `!!document.getElementById('paste')`);
  await A.ev(`document.getElementById('paste').value = ${JSON.stringify(answer)}; document.querySelector('[data-act=paste-ok]').click(); true`);
  } else {
  const code = await waitFor(A, `document.querySelector('.room-code b')?.textContent`);
  check('صاحب الغرفة طلعله رقم غرفة', /^\d{4}$/.test(code || ''), code || '');
  await B.ev(`document.querySelector('[data-act=net]').click(); document.querySelector('[data-act=net-join]').click(); true`);
  await waitFor(B, `!!document.getElementById('room-code')`);
  // بنكتبه بالأرقام العربية عشان نتأكد إنها بتنقلب
  const ar = code.replace(/\d/g, (d) => String.fromCharCode(0x660 + Number(d)));
  await B.ev(`document.getElementById('my-name').value = 'رامي'; document.getElementById('room-code').value = '${ar}'; document.querySelector('[data-act=join-code]').click(); true`);
  }
  const seatOf = GS;
  const joined = await waitFor(A, `window.__shadda.net.peers[${seatOf}] && window.__shadda.net.peers[${seatOf}].name === 'رامي'`, 30000);
  check(JOIN === 'qr' ? 'الجوالين وصلوا ببعض (WebRTC بدون سيرفر)' : 'الضيف دخل برقم الغرفة بس', !!joined);
  const guestLobby = await waitFor(B, `document.body.textContent.includes('إنت بالغرفة') && document.body.textContent.includes('سامي')`);
  check('الضيف شايف الغرفة واسم صاحبها', !!guestLobby);

  // يلا نبلّش
  await A.ev(`document.querySelector('[data-act=net-start]').click(); true`);
  const guestIn = await waitFor(B, `!!document.getElementById('g-table') && document.querySelectorAll('#g-hand .hc').length === 13`);
  check('اللعبة بلشت عند الضيف و13 ورقة بإيده', !!guestIn);
  const hiddenOk = await B.ev(`(() => { const s = window.__shadda.st(); return [0,1,2,3].filter(p => p !== ${GS}).every(p => s.hands[p].every(c => c.s === 'X')) && s.hands[${GS}].every(c => c.s !== 'X'); })()`);
  check('الضيف ما بيوصله ورق غيره', hiddenOk === true);
  const names = await B.ev(`[...document.querySelectorAll('.seat .nm')].map(e => e.textContent).join('|')`);
  check('الأسماء ظاهرة عند الضيف', /سامي/.test(names) && /أنت/.test(names), names);

  // لعب كامل: الاتنين بيلعبوا عشوائي قانوني، والكمبيوتر بالكرسيين الباقيين
  await A.ev(AUTOPLAY); await B.ev(AUTOPLAY);
  const t0 = Date.now();
  let guestMoves = 0, lastLen = 13;
  while (Date.now() - t0 < (GAME === 'kingdoms' ? 240000 : 120000)) {
    const over = await A.ev(`window.__shadda.st().phase === 'gameOver'`);
    const len = await B.ev(`window.__shadda.st().hands[${GS}].length`).catch(() => lastLen);
    if (len < lastLen) guestMoves += lastLen - len;
    lastLen = len;
    if (over) break;
    await sleep(300);
  }
  const res = await A.ev(`(() => { const s = window.__shadda.st(); return { phase: s.phase, scores: s.scores, rounds: s.history.length }; })()`);
  console.log('اللعبة:', GAME);
  check('اللعبة خلصت للآخر', res.phase === 'gameOver', JSON.stringify(res));
  if (res.phase !== 'gameOver') {
    const diag = `(() => { const s = window.__shadda.st(), u = window.__shadda.ui(), n = window.__shadda.net; return JSON.stringify({ phase: s.phase, turn: s.turn, hands: s.hands.map(h => h.length), trick: (s.trick||[]).length, showLast: u.showLast, inbox: n.inbox.length, err: u.err, modal: !!u.modal, panel: document.querySelector('#g-panel')?.textContent, gmodal: document.querySelector('#g-modal')?.textContent.slice(0,80), enabled: document.querySelectorAll('.hc:not([disabled])').length }); })()`;
    console.log('A:', await A.ev(diag));
    console.log('B:', await B.ev(diag));
  }
  check('الضيف لعب ورق من جواله', guestMoves > 0, `(${guestMoves} ورقة على الأقل)`);
  const guestRes = await waitFor(B, `window.__shadda.st().phase === 'gameOver' && JSON.stringify(window.__shadda.st().scores)`);
  check('الضيف شايف نفس النتيجة', guestRes === JSON.stringify(res.scores), String(guestRes));

  // الضيف بيطلع: الكمبيوتر بيكمّل محله
  await A.ev(`document.querySelector('[data-act=again]').click(); true`);
  await waitFor(B, `window.__shadda.st().phase !== 'gameOver'`);
  await B.send('Page.navigate', { url: 'about:blank' });
  const took = await waitFor(A, `window.__shadda.cfg().humans[${GS}] === false`, 20000);
  check('لما الضيف يطلع، الكمبيوتر بيكمّل محله', !!took);

  check('ما في أخطاء بالصفحتين', A.errors.length === 0 && B.errors.length === 0, [...A.errors, ...B.errors].join(' | ').slice(0, 300));
} catch (e) {
  console.error(e);
  ok = false;
} finally {
  server.kill();
  br.kill();
}
console.log(ok ? '\nكلّه تمام' : '\nفي فشل');
process.exit(ok ? 0 : 1);
