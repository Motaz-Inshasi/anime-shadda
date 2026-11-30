// الواجهة: بتعرض الحالة وبتنادي منطق اللعبة. ما في أي طلب للنت ولا تتبع.
// الأداء: شاشة اللعب بتنبني مرة وحدة، وبعدين بس الأجزاء اللي تغيّرت بتتحدّث (الإيد واللمّة بمفاتيح).
// الحركة: transform/opacity بس (Web Animations)، وبتنطفي مع prefers-reduced-motion.
// اللعب مع الأصحاب: جوال صاحب الغرفة هو الحكم (host)، والضيوف (guest) بيبعتوا حركاتهم وبيوصلهم ورقهم بس.
import { cardURL, preloadAll, rankLabel } from '../cards/art.js';
import { SUIT_NAME, SUIT_SYMBOL, SUITS, sortHand, cid } from '../core/cards.js';
import * as T from '../games/tarneeb.js';
import * as X from '../games/trex.js';
import * as TA from '../ai/tarneebAI.js';
import * as XA from '../ai/trexAI.js';
import { perform, viewFor } from '../games/actions.js';
import * as RTC from '../net/rtc.js';
import * as SIG from '../net/signal.js';
import { qrSVG, startScan } from '../net/qr.js';
import { RULES_HTML } from './rules.js';

const SAVE_KEY = 'shadda.save.v1';
const PREF_KEY = 'shadda.prefs.v1';
// ?fast للفحص الآلي بس: بيسرّع الكمبيوتر.
const FAST = new URLSearchParams(location.search).has('fast');
const BOT_DELAY = FAST ? 20 : 620;
const TRICK_PAUSE = FAST ? 30 : 750;
const RM = matchMedia('(prefers-reduced-motion: reduce)');
const motion = () => !RM.matches && !FAST && 'animate' in Element.prototype;
const $app = document.getElementById('app');
const $ = (id) => document.getElementById(id);

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* التخزين مقفول: بنكمّل بدونه */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};

let prefs = { target: 31, doubling: true, humans: 1, name: '', ...(store.get(PREF_KEY) || {}) };
let cfg = null;
let st = null;
let ui = { screen: 'home', setup: null, sel: null, showLast: false, viewSeat: 0, ready: true, dbl: [], modal: null, err: '', dealing: false };
let timer = null;

// حالة الشبكة
const net = {
  peers: [null, null, null, null], // عند صاحب الغرفة: { link, pc, name } لكل كرسي
  host: null,                      // عند الضيف: الرابط مع صاحب الغرفة
  mySeat: 0,
  inbox: [],
  pumping: false,
  sig: null,     // عند صاحب الغرفة: الخط مع الموزّع (للدخول برقم الغرفة)
  room: null,    // { state: 'opening' | 'open' | 'off', code }
  pending: {},   // كراسي في حدا عم يدخل عليها برقم الغرفة
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => (n > 0 ? '+' + n : String(n));
const RANK_AR = { 11: 'شب', 12: 'بنت', 13: 'شيخ', 14: 'آص' };
const cardName = (c) => `${RANK_AR[c.r] || c.r} ${SUIT_NAME[c.s]}`;
const img = (c, cls = '') => `<img src="${cardURL(c)}" alt="${c ? esc(cardName(c)) : 'ورقة مقلوبة'}" class="${cls}" draggable="false" decoding="async">`;
const red = (s) => s === 'H' || s === 'D';
const G = () => (cfg.game === 'tarneeb' ? T : X);
const rel = (seat) => (seat - ui.viewSeat + 4) % 4;
const humanCount = () => cfg.humans.filter(Boolean).length;
const passMode = () => !cfg.net && humanCount() > 1;
const SEAT_COLORS = ['#e3b65f', '#5fb8e3', '#e3825f', '#a58be3'];
const setHTML = (el, html) => { if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };
const cleanName = (s) => String(s || '').replace(/[<>&"]/g, '').trim().slice(0, 14);
const gameTitle = (g, v) => (g === 'tarneeb' ? 'طرنيب' : v === 'complex' ? 'تركس كومبلكس' : 'تركس ممالك');

// ───── الأسماء والمقاعد ─────
function seatNames(game, humans) {
  const n = humans.filter(Boolean).length;
  if (n === 1) return game === 'tarneeb' ? ['أنت', 'اليمين', 'شريكك', 'اليسار'] : ['أنت', 'اليمين', 'المقابل', 'اليسار'];
  let h = 0;
  return humans.map((isH) => (isH ? `لاعب ${['١', '٢', '٣', '٤'][h++]}` : 'كمبيوتر'));
}
const humanSeats = (n) => [[true, false, false, false], [true, false, true, false], [true, true, true, false], [true, true, true, true]][n - 1];
const names = () => cfg.names.map((x, i) => (cfg.net && i === ui.viewSeat ? 'أنت' : x));
function teamNames() {
  if (passMode()) return ['فريق أ', 'فريق ب'];
  const t = ['هم', 'هم'];
  t[ui.viewSeat % 2] = 'نحنا';
  return t;
}
const teamCls = (t) => (t === ui.viewSeat % 2 ? 'us' : 'them');

// ───── حفظ واسترجاع ─────
function save() {
  if (!st || (cfg && cfg.net)) return; // لعب الشبكة ما بينحفظ
  if (st.phase === 'gameOver') return store.del(SAVE_KEY);
  store.set(SAVE_KEY, { cfg, st, viewSeat: ui.viewSeat });
}

function newState(c) {
  return c.game === 'tarneeb' ? T.newTarneeb({ target: c.target, dealer: 3 }) : X.newTrex({ variant: c.variant, doubling: c.doubling });
}

function startGame(setup) {
  const humans = humanSeats(setup.humans);
  cfg = { game: setup.game, variant: setup.variant, humans, names: seatNames(setup.game, humans), target: setup.target, doubling: setup.doubling, net: null };
  st = newState(cfg);
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: 0, ready: setup.humans === 1, dbl: [], modal: null, err: '', dealing: true, hideResult: false };
  save();
  render();
  go();
}

function resume() {
  const s = store.get(SAVE_KEY);
  if (!s || !s.cfg || !s.st) return;
  cfg = { ...s.cfg, net: null }; st = s.st;
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: s.viewSeat || 0, ready: !passMode(), dbl: [], modal: null, err: '', dealing: true };
  render();
  go();
}

// ───── تنفيذ حركة ─────
const handKey = (s) => (s && s.hands ? s.hands.map((h) => h.map(cid).join('')).join('|') : '');
const trickCount = (s) => (s && s.tricks ? s.tricks.reduce((a, b) => a + b, 0) : 0);

function apply(ns, ev = null) {
  const prev = st || {};
  lastTick = Date.now();
  const completed = !!ns.lastTrick && trickCount(ns) > trickCount(prev);
  const dealt = ns.hands && ns.hands[0].length === 13 && handKey(ns) !== handKey(prev);
  st = ns;
  ui.sel = null; ui.err = ''; ui.dealing = ui.dealing || dealt;
  if (dealt) { if (ui.modal === menuModal || ui.modal === logModal) ui.modal = null; ui.hideResult = false; }
  save();
  if (cfg.net === 'host') broadcast(ev);
  if (completed) {
    // اللمّة كاملة بتضل ظاهرة شوي، وبعدين بتنسحب لعند اللي أكلها
    ui.showLast = true;
    clearTimeout(timer);
    update(ev);
    timer = setTimeout(async () => {
      await collectTrick(ns.lastTrick.winner);
      ui.showLast = false;
      go();
    }, TRICK_PAUSE);
    return;
  }
  update(ev);
  go();
}

function act(fn, ev) {
  try { apply(fn(), ev); } catch (e) { ui.err = 'ما بتزبط هالحركة'; update(); console.warn(e); }
}

// حركة من اللاعب اللي ماسك هالجهاز
function dispatch(a, ev = null) {
  if (cfg.net === 'guest') {
    ui.sel = null;
    if (net.host) net.host.send({ t: 'act', a });
    update();
    return;
  }
  act(() => perform(st, ui.viewSeat, a), ev);
}

// الرسائل اللي بتوصل بالشبكة بتستنّى إذا اللمّة لسا ظاهرة، عشان الحركة ما تتلخبط
function pump() {
  if (net.pumping) return;
  net.pumping = true;
  try { while (net.inbox.length && !ui.showLast) net.inbox.shift()(); } finally { net.pumping = false; }
}

// الحلقة: إذا الدور لكمبيوتر بيلعب بعد شوي.
function go() {
  clearTimeout(timer);
  botPending = false;
  if (ui.screen !== 'game') return;
  update();
  if (ui.showLast || !st) return;
  pump();
  if (cfg.net === 'guest' || ui.showLast) return;
  const a = G().actor(st);
  if (!a) return;
  if (cfg.humans[a.seat]) {
    if (passMode() && a.seat !== ui.viewSeat) {
      ui.viewSeat = a.seat; ui.ready = false; ui.sel = null; save(); update();
    }
    if (cfg.game === 'trex' && a.kind === 'trex' && (cfg.net === 'host' || ui.ready) && !X.trexMoves(st, a.seat).length) {
      timer = setTimeout(() => act(() => X.trexPass(st, a.seat)), FAST ? 20 : 900);
    }
    return;
  }
  botPending = true;
  timer = setTimeout(botStep, BOT_DELAY);
}

// شبكة أمان: إذا دور الكمبيوتر وما في شي مجدول (أو اللمّة علقت ظاهرة)، كمّل.
let botPending = false;
let lastTick = Date.now();
setInterval(() => {
  if (ui.screen !== 'game' || !st || !cfg || cfg.net === 'guest') return;
  const idle = Date.now() - lastTick;
  if (ui.showLast && idle > TRICK_PAUSE + 2500) { ui.showLast = false; go(); return; }
  if (ui.modal) return;
  const a = G().actor(st);
  if (a && !cfg.humans[a.seat] && !ui.showLast && !botPending && idle > 1500) go();
}, 1000);

function botStep() {
  botPending = false;
  lastTick = Date.now();
  const a = G().actor(st);
  if (!a || cfg.humans[a.seat]) return;
  const s = a.seat;
  const ev = (card) => ({ seat: s, card });
  if (cfg.game === 'tarneeb') {
    if (a.kind === 'bid') return act(() => T.placeBid(st, s, TA.aiBid(st, s)));
    if (a.kind === 'trump') return act(() => T.chooseTrump(st, s, TA.aiTrump(st, s)));
    const c = TA.aiPlay(st, s);
    return act(() => T.playCard(st, s, c), ev(c));
  }
  if (a.kind === 'contract') return act(() => X.chooseContract(st, s, XA.aiContract(st, s)));
  if (a.kind === 'double') return act(() => X.declareDoubles(st, s, XA.aiDoubles(st, s)));
  if (a.kind === 'play') { const c = XA.aiPlay(st, s); return act(() => X.playCard(st, s, c), ev(c)); }
  const c = XA.aiTrex(st, s);
  return act(() => (c ? X.trexPlay(st, s, c) : X.trexPass(st, s)), c ? ev(c) : null);
}

// ───── الشبكة: صاحب الغرفة ─────
const SEAT_LABEL = (game) => ['أنت', 'يمينك', game === 'tarneeb' ? 'شريكك (مقابلك)' : 'مقابلك', 'يسارك'];

function guestCfg() {
  return { game: cfg.game, variant: cfg.variant, target: cfg.target, doubling: cfg.doubling, humans: cfg.humans, names: cfg.names, net: 'guest' };
}

function broadcast(ev = null) {
  if (!cfg || cfg.net !== 'host') return;
  for (let s = 1; s < 4; s++) {
    const p = net.peers[s];
    if (p) p.link.send({ t: 'state', cfg: guestCfg(), st: viewFor(st, s), ev });
  }
}

function lobbySeats() {
  const L = ui.lobby;
  return [0, 1, 2, 3].map((s) => (s === 0 ? L.myName : net.peers[s] ? net.peers[s].name : null));
}

function sendLobby() {
  const L = ui.lobby;
  if (!L) return;
  const seats = lobbySeats();
  for (let s = 1; s < 4; s++) {
    const p = net.peers[s];
    if (p) p.link.send({ t: 'lobby', seats, game: L.game, variant: L.variant, target: L.target, doubling: L.doubling });
  }
}

function openRoom() {
  const s = ui.setup;
  const myName = cleanName($('my-name')?.value) || prefs.name || 'أنا';
  prefs = { ...prefs, name: myName, target: s.target, doubling: s.doubling };
  store.set(PREF_KEY, prefs);
  closeRoom();
  ui.lobby = { game: s.game, variant: s.variant, target: s.target, doubling: s.doubling, myName };
  ui.screen = 'lobby';
  render();
  RTC.warmCamera(); // إذن الكاميرا بيحسّن الوصل وبيلزمنا للمسح
  startSignal();
}

// ───── رقم الغرفة: الضيف بيكتبه وبيدخل لحاله ─────
async function startSignal() {
  stopSignal();
  const room = { state: 'opening' };
  net.room = room;
  if (ui.screen === 'lobby') render();
  try {
    const { code, sig } = await SIG.openRoom(onKnock);
    if (net.room !== room || ui.screen !== 'lobby') { sig.close(); return; }
    net.sig = sig;
    net.room = { state: 'open', code };
  } catch {
    if (net.room === room) net.room = { state: 'off' };
  }
  if (ui.screen === 'lobby') render();
}

function stopSignal() {
  if (net.sig) { net.sig.close(); net.sig = null; }
  net.room = null;
  for (const s in net.pending) { const pc = net.pending[s]; if (pc && pc.close) { try { pc.close(); } catch { /* */ } } }
  net.pending = {};
}

async function onKnock(src, sdp, cid) {
  if (ui.screen !== 'lobby') return;
  const seat = [1, 2, 3].find((s) => !net.peers[s] && !net.pending[s] && !(ui.invite && ui.invite.seat === s));
  if (!seat) return; // الغرفة مليانة: الضيف بيطلعله إنه ما لقاها
  net.pending[seat] = true;
  render();
  let pc = null;
  try {
    const r = await RTC.hostAnswer(sdp);
    pc = r.pc;
    if (!net.pending[seat]) throw new Error('gone');
    net.pending[seat] = pc;
    if (net.sig) net.sig.send('ANSWER', src, 'answer', r.sdp, cid);
    const dc = await Promise.race([r.dcP, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 25000))]);
    await RTC.opened(dc, 20000);
    if (net.pending[seat] !== pc) throw new Error('gone');
    delete net.pending[seat];
    onGuestOpen(seat, pc, dc);
  } catch (e) {
    console.warn(e);
    if (pc) { try { pc.close(); } catch { /* */ } }
    if (net.pending[seat] === pc || net.pending[seat] === true) delete net.pending[seat];
    if (ui.screen === 'lobby') render();
  }
}

function closeRoom() {
  for (let s = 1; s < 4; s++) {
    const p = net.peers[s];
    if (p) { p.link.send({ t: 'bye' }); p.gone = true; p.link.close(); try { p.pc.close(); } catch { /* */ } }
    net.peers[s] = null;
  }
  cancelInvite();
  stopSignal();
}

async function startInvite(seat) {
  cancelInvite();
  ui.invite = { seat, step: 'making' };
  ui.modal = inviteModal;
  render();
  try {
    const { pc, dc, code } = await RTC.hostOffer();
    if (!ui.invite || ui.invite.seat !== seat) { pc.close(); return; }
    ui.invite = { ...ui.invite, step: 'offer', code, pc, dc, qr: await qrSVG(code) };
    dc.addEventListener('open', () => onGuestOpen(seat, pc, dc), { once: true });
  } catch (e) {
    console.warn(e);
    if (ui.invite) ui.invite = { ...ui.invite, step: 'error', err: 'ما زبط نجهّز الكود. جرّب كمان مرة.' };
  }
  render();
}

function cancelInvite(keepPc = false) {
  const inv = ui.invite;
  if (inv && inv.pc && !keepPc) { try { inv.pc.close(); } catch { /* */ } }
  ui.invite = null;
  if (ui.modal === inviteModal) ui.modal = null;
}

async function hostGotAnswer(code) {
  const inv = ui.invite;
  if (!inv || !inv.pc) return;
  ui.invite = { ...inv, step: 'connecting', err: '' };
  render();
  try {
    await RTC.hostAccept(inv.pc, code);
    await RTC.opened(inv.dc, 20000);
  } catch (e) {
    console.warn(e);
    if (ui.invite && ui.invite.seat === inv.seat) {
      const msg = /صاحب غرفة|ضيف/.test(e.message) ? e.message : 'ما قدرنا نوصل. تأكدوا إنكم على نفس الواي فاي أو الهوتسبوت، وجرّبوا كمان مرة.';
      ui.invite = { ...ui.invite, step: 'error', err: msg };
      render();
    }
  }
}

function onGuestOpen(seat, pc, dc) {
  const link = RTC.wire(dc, (m) => onHostMsg(seat, m), () => onGuestGone(seat));
  pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') link.close(); });
  net.peers[seat] = { link, pc, name: 'ضيف' };
  link.send({ t: 'welcome', seat, host: ui.lobby ? ui.lobby.myName : '' });
  if (ui.invite && ui.invite.seat === seat) cancelInvite(true);
  sendLobby();
  render();
}

function onHostMsg(seat, m) {
  const p = net.peers[seat];
  if (!p) return;
  if (m.t === 'hello') {
    p.name = cleanName(m.name) || 'ضيف';
    if (ui.screen === 'game' && cfg && cfg.net === 'host') { cfg.names[seat] = p.name; broadcast(); update(); }
    sendLobby();
    if (ui.screen === 'lobby') render();
  } else if (m.t === 'act' && ui.screen === 'game' && cfg && cfg.net === 'host') {
    net.inbox.push(() => {
      try {
        const ns = perform(st, seat, m.a);
        const ev = m.a && m.a.k === 'play' && m.a.card ? { seat, card: { s: String(m.a.card.s), r: Number(m.a.card.r) } } : null;
        apply(ns, ev);
      } catch {
        p.link.send({ t: 'err', msg: 'ما بتزبط هالحركة' });
        broadcast();
      }
    });
    pump();
  }
}

function onGuestGone(seat) {
  const p = net.peers[seat];
  if (!p) return;
  net.peers[seat] = null;
  if (p.gone) return;
  if (ui.screen === 'game' && cfg && cfg.net === 'host') {
    // الكمبيوتر بيكمّل محل اللي انقطع
    cfg.humans[seat] = false;
    cfg.names[seat] = `${p.name} 🤖`;
    toast(`${p.name} انقطع — الكمبيوتر بيكمّل محله`);
    broadcast();
    go();
  } else {
    sendLobby();
    render();
  }
}

function startNetGame() {
  stopSignal(); // خلص الدخول: الموزّع ما عاد إله لزمة
  const L = ui.lobby;
  const humans = [true, !!net.peers[1], !!net.peers[2], !!net.peers[3]];
  const nm = [L.myName, ...[1, 2, 3].map((s) => (net.peers[s] ? net.peers[s].name : `كمبيوتر ${['', '١', '٢', '٣'][s]}`))];
  cfg = { game: L.game, variant: L.variant, humans, names: nm, target: L.target, doubling: L.doubling, net: 'host' };
  st = newState(cfg);
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: 0, ready: true, dbl: [], modal: null, err: '', dealing: true, hideResult: false };
  net.inbox = [];
  render();
  broadcast();
  go();
  keepAwake();
}

// ───── الشبكة: الضيف ─────
function openJoin() {
  leaveRoom();
  ui.join = { step: 'code', name: prefs.name || '' };
  ui.screen = 'join';
  render();
}

async function guestGotOffer(code) {
  const name = cleanName($('my-name')?.value) || ui.join?.name || prefs.name || 'ضيف';
  prefs = { ...prefs, name };
  store.set(PREF_KEY, prefs);
  ui.join = { ...ui.join, name, step: 'making', err: '' };
  render();
  try {
    const { pc, dcP, code: answer } = await RTC.guestAnswer(code);
    net.pc = pc;
    ui.join = { ...ui.join, step: 'answer', code: answer, qr: await qrSVG(answer) };
    render();
    const dc = await Promise.race([dcP, new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 120000))]);
    await RTC.opened(dc, 20000);
    guestLinked(pc, dc, name);
  } catch (e) {
    console.warn(e);
    const msg = /صاحب غرفة|ضيف/.test(e.message) ? e.message : e.message === 'bad code' ? 'هاد مش كود غرفة. امسح الكود اللي على جوال صاحب الغرفة.' : 'ما قدرنا نوصل. تأكدوا إنكم على نفس الواي فاي أو الهوتسبوت، وجرّبوا كمان مرة.';
    ui.join = { ...ui.join, step: 'error', err: msg };
    render();
  }
}

function guestLinked(pc, dc, name) {
  net.host = RTC.wire(dc, onGuestMsg, onHostGone);
  pc.addEventListener('connectionstatechange', () => { if (pc.connectionState === 'failed' || pc.connectionState === 'closed') net.host && net.host.close(); });
  net.host.send({ t: 'hello', name });
  ui.join = { ...ui.join, step: 'waiting' };
  render();
}

// الأرقام العربية (٤٨٢٧) بتنقلب لإنجليزية
const digits = (s) => String(s || '').replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660).replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0).replace(/\D/g, '');

async function guestJoinCode() {
  if (!ui.join || ui.join.step !== 'code') return;
  const code = digits($('room-code')?.value);
  const name = cleanName($('my-name')?.value) || ui.join.name || prefs.name || 'ضيف';
  prefs = { ...prefs, name };
  store.set(PREF_KEY, prefs);
  if (!SIG.validCode(code)) { ui.join = { ...ui.join, name, code4: code, err: 'رقم الغرفة 4 أرقام، بتلاقيه على جوال صاحب الغرفة.' }; return render(); }
  ui.join = { ...ui.join, name, code4: code, step: 'finding', err: '' };
  render();
  let pc = null;
  try {
    const o = await RTC.guestOffer();
    pc = o.pc;
    net.pc = pc;
    const ans = await SIG.knock(code, o.sdp);
    if (net.pc !== pc) return;
    ui.join = { ...ui.join, step: 'connecting' };
    render();
    await RTC.guestFinish(pc, ans);
    await RTC.opened(o.dc, 20000);
    if (net.pc !== pc) return;
    guestLinked(pc, o.dc, name);
  } catch (e) {
    console.warn(e);
    if (pc && net.pc !== pc) return;
    if (pc) { try { pc.close(); } catch { /* */ } }
    net.pc = null;
    const msg = e.message === 'offline' ? 'ما في نت هلق، والرقم بيحتاج نت لثواني. اطلب من صاحب الغرفة يكبس «بالـ QR» على كرسيك، وامسح الكود.'
      : e.message === 'no room' ? 'ما لقينا غرفة بهالرقم، أو الغرفة مليانة. تأكد من الرقم وجرّب كمان مرة.'
        : 'لقينا الغرفة بس ما قدرنا نوصل. تأكدوا إنكم على نفس الواي فاي أو الهوتسبوت، وجرّبوا كمان مرة.';
    ui.join = { ...ui.join, step: 'code', err: msg };
    render();
  }
}

function onGuestMsg(m) {
  if (m.t === 'welcome') {
    net.mySeat = Number(m.seat) || 1;
    ui.join = { ...ui.join, step: 'lobby', host: cleanName(m.host) };
    if (ui.screen === 'join') render();
  } else if (m.t === 'lobby') {
    ui.join = { ...ui.join, step: 'lobby', seats: Array.isArray(m.seats) ? m.seats.map((x) => (x ? cleanName(x) : null)) : [], game: m.game, variant: m.variant, target: m.target };
    if (ui.screen === 'join') render();
  } else if (m.t === 'state' && m.st && m.cfg) {
    net.inbox.push(() => applyRemote(m));
    pump();
  } else if (m.t === 'err') {
    ui.err = String(m.msg || 'ما بتزبط هالحركة').slice(0, 60);
    update();
  } else if (m.t === 'bye') {
    net.host && net.host.close();
  }
}

function applyRemote(m) {
  const c = m.cfg;
  cfg = { game: c.game, variant: c.variant, target: c.target, doubling: c.doubling, humans: c.humans, names: c.names.map(cleanName), net: 'guest' };
  if (ui.screen !== 'game' || !st) {
    st = m.st;
    ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: net.mySeat, ready: true, dbl: [], modal: null, err: '', dealing: true, hideResult: false };
    render();
    keepAwake();
    return;
  }
  apply(m.st, m.ev || null);
}

function onHostGone() {
  if (!net.host) return;
  net.host = null;
  if (ui.screen === 'game' || ui.screen === 'join') {
    ui.modal = () => sheet('انقطع الاتصال', '<p>انقطع الاتصال بصاحب الغرفة. إذا لسا بدكم تلعبوا، افتحوا غرفة جديدة.</p>', '<button class="primary" data-act="home">الرئيسية</button>');
    render();
  }
}

function leaveRoom() {
  if (net.host) { const h = net.host; net.host = null; h.close(); }
  if (net.pc) { try { net.pc.close(); } catch { /* */ } net.pc = null; }
  net.inbox = [];
}

// ───── مساعدات ─────
let wake = null;
async function keepAwake() {
  try { if (navigator.wakeLock && (!wake || wake.released)) wake = await navigator.wakeLock.request('screen'); } catch { /* */ }
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && cfg && cfg.net && ui.screen === 'game') keepAwake();
});

let toastT = null;
function toast(msg) {
  let el = $('toast');
  if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastT);
  toastT = setTimeout(() => el.classList.remove('show'), 3500);
}

// الكاميرا: بتشتغل لحالها لما يكون في <video id="scanv"> على الشاشة
let scanStop = null, scanEl = null;
function ensureScanner() {
  const v = $('scanv');
  if (v && v === scanEl) return;
  if (scanStop) { scanStop(); scanStop = null; }
  scanEl = v;
  if (!v) return;
  startScan(v, (text) => {
    scanStop = null; scanEl = null;
    onScanned(text);
  }, () => {
    const box = $('scan-err');
    if (box) box.textContent = 'ما قدرنا نفتح الكاميرا — الصق الكود تحت بدالها.';
  }).then((stop) => { if (scanEl === v) scanStop = stop; else stop(); });
}
function onScanned(text) {
  if (ui.screen === 'join') return guestGotOffer(text);
  if (ui.invite) return hostGotAnswer(text);
}

// ───── الحركة ─────
const center = (r) => ({ x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width });
const avatarRect = (seat) => {
  const el = $(`g-s${rel(seat)}`);
  const av = el && el.querySelector('.av');
  return av ? av.getBoundingClientRect() : null;
};

function flyIn(el, from, dur = 320) {
  if (!motion() || !from || !el) return;
  const a = center(from), b = center(el.getBoundingClientRect());
  const s = Math.max(0.35, Math.min(1.4, a.w / b.w));
  el.animate(
    [{ transform: `translate(${a.x - b.x}px, ${a.y - b.y}px) scale(${s})`, opacity: 0.4 }, { transform: 'none', opacity: 1 }],
    { duration: dur, easing: 'cubic-bezier(.2,.75,.25,1)' },
  );
}

function collectTrick(winner) {
  const slots = [...($('g-center')?.children || [])];
  const to = avatarRect(winner);
  if (!motion() || !to || !slots.length) return Promise.resolve();
  const t = center(to);
  return Promise.all(slots.map((el, i) => {
    const b = center(el.getBoundingClientRect());
    return el.animate(
      [{ transform: 'none', opacity: 1 }, { transform: `translate(${t.x - b.x}px, ${t.y - b.y}px) scale(.3)`, opacity: 0 }],
      { duration: 380, delay: i * 25, easing: 'cubic-bezier(.5,0,.75,.2)', fill: 'forwards' },
    ).finished.catch(() => {});
  }));
}

// توزيع: ورق بيطير من نص الطاولة لعند كل لاعب
function dealFx() {
  if (!motion()) return;
  const tbl = $('g-table');
  const c = $('g-center');
  if (!tbl || !c) return;
  const from = center(c.getBoundingClientRect());
  const tr = tbl.getBoundingClientRect();
  for (const r of [1, 2, 3]) {
    const av = $(`g-s${r}`)?.querySelector('.av');
    if (!av) continue;
    const to = center(av.getBoundingClientRect());
    for (let i = 0; i < 4; i++) {
      const im = document.createElement('img');
      im.src = cardURL(null);
      im.className = 'fx-card';
      im.style.left = `${from.x - tr.left}px`;
      im.style.top = `${from.y - tr.top}px`;
      tbl.appendChild(im);
      im.animate(
        [{ transform: 'translate(-50%,-50%) scale(.9)', opacity: 1 }, { transform: `translate(calc(-50% + ${to.x - from.x}px), calc(-50% + ${to.y - from.y}px)) scale(.5) rotate(${(i - 2) * 12}deg)`, opacity: 0.2 }],
        { duration: 420, delay: i * 70 + r * 30, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' },
      ).finished.then(() => im.remove(), () => im.remove());
    }
  }
}

// ───── الرسم ─────
function render() {
  if (ui.screen === 'game') {
    if (!$('g-table')) mountGame();
    update();
    return;
  }
  if (!$('scr')) $app.innerHTML = '<div id="scr"></div><div id="g-modal"></div>';
  const html = ui.screen === 'home' ? homeHTML() : ui.screen === 'setup' ? setupHTML() : ui.screen === 'net' ? netHTML()
    : ui.screen === 'lobby' ? lobbyHTML() : ui.screen === 'join' ? joinHTML() : '';
  setHTML($('scr'), html);
  setHTML($('g-modal'), ui.modal ? ui.modal() : '');
  ensureScanner();
}

function homeHTML() {
  const saved = store.get(SAVE_KEY);
  const what = saved && saved.cfg ? gameTitle(saved.cfg.game, saved.cfg.variant) : '';
  const fan = [{ s: 'S', r: 14 }, { s: 'H', r: 13 }, { s: 'D', r: 12 }, { s: 'C', r: 11 }];
  return `<div class="home">
    <div class="logo"><div class="fan">${fan.map((c, i) => `<span style="--i:${i}">${img(c)}</span>`).join('')}</div>
      <h1>شدّة</h1><p>طرنيب وتركس — بتشتغل بدون نت</p></div>
    ${saved && saved.cfg ? `<button class="big-btn primary" data-act="resume"><b>كمّل اللعبة</b><small>${what} — من وين ما وقفت</small></button>` : ''}
    <button class="big-btn friends" data-act="net"><span class="ico">📱</span><b>العب مع أصحابك</b><small>كل واحد على جواله — بدون نت</small></button>
    <div class="sep">أو العب على هالجوال</div>
    <button class="big-btn" data-act="setup" data-game="tarneeb"><span class="ico">♠</span><b>طرنيب</b><small>فريقين متقابلين، مزايدة وطرنيب</small></button>
    <button class="big-btn" data-act="setup" data-game="trex" data-variant="kingdoms"><span class="ico red">♥</span><b>تركس ممالك</b><small>فرادى، 4 ممالك × 5 عقود</small></button>
    <button class="big-btn" data-act="setup" data-game="trex" data-variant="complex"><span class="ico red">♦</span><b>تركس كومبلكس</b><small>فرادى، 4 ممالك × عقدين</small></button>
    ${installed() ? '' : `<button class="install-btn" data-act="install"><span aria-hidden="true">⬇</span> نزّل اللعبة على جوالك</button>`}
    <div class="home-links"><button class="link-btn" data-act="rules">📖 القواعد</button></div>
  </div>`;
}

// ───── تنزيل اللعبة كتطبيق (PWA) ─────
let installEvt = null; // أندرويد/كروم: المتصفح بيعطينا نافذة التثبيت الأصلية
const installed = () => !!(matchMedia('(display-mode: standalone)').matches || navigator.standalone);
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => { installEvt = null; if (ui.screen === 'home') render(); });

async function install() {
  if (installEvt) {
    const e = installEvt;
    installEvt = null;
    e.prompt();
    try { await e.userChoice; } catch { /* */ }
    return render();
  }
  ui.modal = installHelp;
  render();
}

function installHelp() {
  const steps = isIOS()
    ? `<ol class="steps"><li>افتح اللعبة بـ <b>Safari</b> (مش من جوا واتساب أو فيسبوك).</li>
        <li>اكبس زر المشاركة <b>⬆︎</b> تحت الشاشة.</li>
        <li>اختار <b>«إضافة إلى الشاشة الرئيسية»</b>، وبعدين <b>إضافة</b>.</li></ol>`
    : `<ol class="steps"><li>افتح اللعبة بـ <b>Chrome</b> (مش من جوا واتساب أو فيسبوك).</li>
        <li>اكبس القائمة <b>⋮</b> فوق.</li>
        <li>اختار <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>.</li></ol>`;
  return sheet('نزّل اللعبة', `${steps}<p class="muted">بعدها بتلاقي «شدّة» على الشاشة الرئيسية، وبتشتغل بدون نت.</p>`);
}

function seg(name, value, options) {
  return `<div class="seg" role="group">${options.map(([v, label]) => `<button data-act="opt" data-k="${name}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('')}</div>`;
}

const nameField = (v) => `<div class="field"><label class="lbl" for="my-name">اسمك</label><input id="my-name" class="txt" maxlength="14" autocomplete="nickname" value="${esc(v || '')}" placeholder="مثلًا: أبو خالد"></div>`;

function setupHTML() {
  const s = ui.setup;
  const pass = s.humans > 1;
  const opts = s.game === 'tarneeb'
    ? `<div class="field"><span class="lbl">بنخلص على كم؟</span>${seg('target', s.target, [[31, '31'], [62, '62']])}</div>`
    : `<div class="field"><span class="lbl">الدبل على البنات والشيخ</span>${seg('doubling', s.doubling, [[true, 'في دبل'], [false, 'بدون دبل']])}</div>`;
  if (s.net) {
    return `<div class="home setup"><h2>غرفة ${gameTitle(s.game, s.variant)}</h2>${nameField(prefs.name)}${opts}
      <button class="big-btn primary" data-act="net-open"><b>افتح الغرفة</b><small>وبعدين بتضيف أصحابك واحد واحد</small></button>
      <button class="link-btn" data-act="net">رجوع</button></div>`;
  }
  return `<div class="home setup">
    <h2>${gameTitle(s.game, s.variant)}</h2>${opts}
    <div class="field"><span class="lbl">مين بيلعب؟</span>${seg('humans', s.humans, [[1, 'أنا والكمبيوتر'], [2, '2 لاعبين'], [3, '3 لاعبين'], [4, '4 لاعبين']])}
      <div class="hint">${pass ? `جهاز واحد بيتمرّر: ${s.humans} لاعبين على نفس الجوال${s.game === 'tarneeb' && s.humans === 2 ? ' (شركاء)' : ''}، والباقي كمبيوتر.` : 'إنت تحت، و3 خصوم كمبيوتر.'}</div></div>
    <button class="big-btn primary" data-act="start"><b>يلا نلعب</b></button>
    <button class="link-btn" data-act="home">رجوع</button>
  </div>`;
}

function netHTML() {
  return `<div class="home">
    <h2>العب مع أصحابك</h2>
    <div class="howto"><b>قبل ما تبلّشوا:</b> كونوا كلكم على نفس الواي فاي، أو واحد يشغّل <b>هوتسبوت</b> من جواله والباقي يدخلوا عليه. الدخول برقم الغرفة بيحتاج نت لثواني بس، واللعب نفسه ما بيصرف نت.</div>
    <div class="sep">مين بيفتح الغرفة؟ اختار اللعبة</div>
    <button class="big-btn" data-act="net-setup" data-game="tarneeb"><span class="ico">♠</span><b>أنا بفتح غرفة طرنيب</b></button>
    <button class="big-btn" data-act="net-setup" data-game="trex" data-variant="kingdoms"><span class="ico red">♥</span><b>أنا بفتح غرفة تركس ممالك</b></button>
    <button class="big-btn" data-act="net-setup" data-game="trex" data-variant="complex"><span class="ico red">♦</span><b>أنا بفتح غرفة تركس كومبلكس</b></button>
    <div class="sep">أو</div>
    <button class="big-btn primary" data-act="net-join"><b>بدي انضم لغرفة صاحبي</b><small>بتكتب رقم الغرفة اللي على جواله</small></button>
    <button class="link-btn" data-act="home">رجوع</button>
  </div>`;
}

function roomCodeHTML() {
  const R = net.room;
  if (R && R.state === 'open') return `<div class="room-code"><small>رقم الغرفة</small><b dir="ltr">${R.code}</b><span>صحابك بيكبسوا «بدي انضم» وبيكتبوا هالرقم</span></div>`;
  if (R && R.state === 'off') return '<div class="room-code off"><span>ما في نت هلق، فما قدرنا نطلّع رقم للغرفة. ضيف صحابك بالـ QR.</span><button class="mini-btn" data-act="room-retry">جرّب كمان مرة</button></div>';
  return '<div class="room-code"><small>عم نطلّع رقم للغرفة…</small></div>';
}

function lobbyHTML() {
  const L = ui.lobby;
  const lab = SEAT_LABEL(L.game);
  const seat = (s) => {
    const p = net.peers[s];
    const inv = ui.invite && ui.invite.seat === s;
    if (s && !p && net.pending[s]) return `<div class="lseat ls${s}"><small>${lab[s]}</small><b>عم يدخل…</b></div>`;
    return `<div class="lseat ls${s}${p ? ' on' : ''}"><small>${lab[s]}</small><b>${p ? esc(p.name) : s === 0 ? esc(L.myName) : 'كمبيوتر 🤖'}</b>
      ${s === 0 ? '' : p ? `<button class="mini-btn ghost" data-act="kick" data-seat="${s}">شيل</button>` : `<button class="mini-btn" data-act="invite" data-seat="${s}">${inv ? '…' : '+ بالـ QR'}</button>`}</div>`;
  };
  const joined = [1, 2, 3].filter((s) => net.peers[s]).length;
  return `<div class="home lobby">
    <h2>غرفتك: ${gameTitle(L.game, L.variant)}${L.game === 'tarneeb' ? ` لـ${L.target}` : ''}</h2>
    ${roomCodeHTML()}
    <p class="hint">اللي بيكتب الرقم بيقعد عأول كرسي فاضي. ما في نت؟ اكبس «بالـ QR» على الكرسي وخلّيه يمسح الكود.</p>
    <div class="lobby-table">${[2, 1, 3, 0].map(seat).join('')}</div>
    <button class="big-btn primary" data-act="net-start"><b>يلا نبلّش</b><small>${joined ? `${joined + 1} لاعبين` : 'لسا ما انضم حدا'} — الكراسي الفاضية بياخدها الكمبيوتر</small></button>
    <button class="link-btn" data-act="net-close">سكّر الغرفة</button>
  </div>`;
}

const scanBox = (title) => `<div class="scan"><p>${title}</p><video id="scanv" class="scan-video" playsinline muted></video><div id="scan-err" class="hint"></div>
  <details class="paste"><summary>ما زبطت الكاميرا؟ الصق الكود</summary><textarea id="paste" dir="ltr" rows="3" placeholder="SH1..."></textarea><div class="btns"><button data-act="paste-ok">تمام</button></div></details></div>`;
const codeBox = (qr, code) => `<div class="qr">${qr}</div><details class="paste"><summary>ما في كاميرا؟ انسخ الكود</summary><textarea readonly dir="ltr" rows="3" class="code-text">${esc(code)}</textarea><div class="btns"><button data-act="copy">انسخ</button></div></details>`;

function joinHTML() {
  const j = ui.join;
  let body = '';
  if (j.step === 'code') {
    body = nameField(j.name) + `<div class="field"><label class="lbl" for="room-code">رقم الغرفة</label><input id="room-code" class="txt code-in" inputmode="numeric" pattern="[0-9]*" maxlength="4" dir="ltr" autocomplete="off" placeholder="••••" value="${esc(j.code4 || '')}"></div>
      ${j.err ? `<p class="msg-err">${esc(j.err)}</p>` : ''}
      <button class="big-btn primary" data-act="join-code"><b>ادخل</b></button>
      <button class="link-btn" data-act="join-scan">ما في نت؟ امسح QR بدالها</button>`;
  } else if (j.step === 'scan') body = nameField(j.name) + scanBox('امسح الكود اللي على جوال صاحب الغرفة:');
  else if (j.step === 'finding') body = '<p class="lead">عم ندوّر عالغرفة…</p>';
  else if (j.step === 'connecting') body = '<p class="lead">لقيناها! عم نوصل…</p>';
  else if (j.step === 'making') body = '<p class="lead">عم نجهّز…</p>';
  else if (j.step === 'answer') body = `<p class="lead">هلق خلّي <b>صاحب الغرفة</b> يمسح هاد الكود من جوالك:</p>${codeBox(j.qr, j.code)}<p class="hint center">بستنّاه يمسح…</p>`;
  else if (j.step === 'waiting') body = '<p class="lead">✓ وصلنا! عم نسلّم…</p>';
  else if (j.step === 'lobby') {
    const seats = j.seats || [];
    const lab = ['صاحب الغرفة', 'يمينه', j.game === 'tarneeb' ? 'شريكه (مقابله)' : 'مقابله', 'يساره'];
    body = `<p class="lead">✓ إنت بالغرفة${j.host ? ` عند <b>${esc(j.host)}</b>` : ''}. بستنّى يبلّش اللعبة…</p>
      ${j.game ? `<p class="hint center">${gameTitle(j.game, j.variant)}${j.game === 'tarneeb' && j.target ? ` لـ${j.target}` : ''}</p>` : ''}
      <div class="lobby-table">${[2, 1, 3, 0].map((s) => `<div class="lseat ls${s}${seats[s] ? ' on' : ''}${s === net.mySeat ? ' me' : ''}"><small>${lab[s]}</small><b>${s === net.mySeat ? 'أنت' : seats[s] ? esc(seats[s]) : 'كمبيوتر 🤖'}</b></div>`).join('')}</div>`;
  } else if (j.step === 'error') body = `<p class="msg-err">${esc(j.err)}</p><div class="btns"><button class="primary" data-act="net-join">جرّب كمان مرة</button></div>`;
  return `<div class="home"><h2>انضم لغرفة صاحبك</h2>${body}<button class="link-btn" data-act="home">رجوع</button></div>`;
}

function inviteModal() {
  const inv = ui.invite;
  if (!inv) return '';
  const lab = SEAT_LABEL(ui.lobby.game)[inv.seat];
  let body = '';
  let btns = '<button data-act="inv-cancel">إلغاء</button>';
  if (inv.step === 'making') body = '<p class="lead">عم نجهّز الكود…</p>';
  else if (inv.step === 'offer') {
    body = `<p><b>1.</b> صاحبك يفتح اللعبة ← "العب مع أصحابك" ← "بدي انضم"، ويمسح هاد الكود:</p>${codeBox(inv.qr, inv.code)}
      <p><b>2.</b> بيطلعله كود على شاشته. اضغط تحت وامسحه إنت.</p>`;
    btns = '<button class="primary" data-act="inv-scan">امسح كود صاحبي</button>' + btns;
  } else if (inv.step === 'scan') body = scanBox('امسح الكود اللي طلع على جوال صاحبك:');
  else if (inv.step === 'connecting') body = '<p class="lead">عم نوصل…</p>';
  else if (inv.step === 'error') { body = `<p class="msg-err">${esc(inv.err)}</p>`; btns = `<button class="primary" data-act="invite" data-seat="${inv.seat}">جرّب كمان مرة</button>` + btns; }
  return `<div class="modal"><div class="sheet" role="dialog" aria-modal="true" aria-label="ضيف صاحب"><h2>ضيف صاحب — ${lab}</h2>${body}<div class="btns">${btns}</div></div></div>`;
}

// ───── شاشة اللعب ─────
function mountGame() {
  $app.innerHTML = `<div class="game">
    <header class="bar" id="g-bar"></header>
    <main class="table" id="g-table">
      <div class="felt"></div>
      ${[2, 1, 3, 0].map((r) => `<div class="seat p${r}" id="g-s${r}"><div class="av"></div><div class="who"><div class="nm"></div><div class="tags"></div></div><div class="bub"></div></div>`).join('')}
      <div class="center" id="g-center"></div>
      <div class="board" id="g-board"></div>
    </main>
    <div class="panel" id="g-panel" aria-live="polite"></div>
    <div class="hand" id="g-hand"></div>
  </div><div id="g-modal"></div>`;
}

function update(ev = null) {
  if (ui.screen !== 'game') return render();
  if (!$('g-table')) mountGame();
  const handBefore = rectsOf($('g-hand'));
  setHTML($('g-bar'), barHTML());
  for (let r = 0; r < 4; r++) updateSeat((ui.viewSeat + r) % 4);
  const trexBoard = cfg.game === 'trex' && st.phase === 'trex';
  $('g-center').hidden = trexBoard;
  $('g-board').hidden = !trexBoard;
  $('g-table').classList.toggle('trexmode', trexBoard);
  $('g-table').classList.toggle('trexgame', cfg.game === 'trex');
  if (!trexBoard && $('g-board').childElementCount) $('g-board').innerHTML = ''; // عقد التركس خلص: امسح اللوحة
  if (trexBoard) updateBoard(ev, handBefore); else updateCenter(ev, handBefore);
  setHTML($('g-panel'), panelHTML());
  updateHand();
  fitBoard();
  setHTML($('g-modal'), modalHTML());
  if (ui.dealing) { ui.dealing = false; dealFx(); }
}

// عقد التركس عالجوال: صفوف التنزيل الأربعة لازم تفوت بين صف اللاعبين فوق وكرسيك تحت.
// على الجوالات القصيرة بنصغّر ورق الصفوف على قد المساحة (ومش أصغر من 28px).
function fitBoard() {
  const t = $('g-table'), b = $('g-board');
  if (!t.classList.contains('trexmode') || innerWidth >= 700) {
    if (t.style.getPropertyValue('--mw')) { t.style.removeProperty('--mw'); b.style.removeProperty('top'); }
    return;
  }
  const tr = t.getBoundingClientRect();
  const top = Math.max(...[1, 2, 3].map((r) => $(`g-s${r}`).getBoundingClientRect().bottom)) - tr.top + 6;
  const bottom = $('g-s0').getBoundingClientRect().top - tr.top - 6;
  const avail = bottom - top;
  // 4 صفوف، كل صف ارتفاعه mw×1.4 + 10، وبيناتهم 6
  const mw = Math.max(24, Math.min(40, Math.floor(((avail - 18) / 4 - 10) / 1.4)));
  if (t.style.getPropertyValue('--mw') !== mw + 'px') t.style.setProperty('--mw', mw + 'px');
  b.style.top = Math.round(top + Math.max(0, (avail - b.offsetHeight) / 2)) + 'px';
}

const rectsOf = (el) => {
  const m = new Map();
  if (el) for (const b of el.children) if (b.dataset.id) m.set(b.dataset.id, b.getBoundingClientRect());
  return m;
};

function barHTML() {
  const n = names();
  const menu = '<button class="icon-btn" data-act="menu" aria-label="القائمة">☰</button>';
  if (cfg.game === 'tarneeb') {
    const tn = teamNames();
    let info = `<b>طرنيب</b><span class="sub">لـ${st.target}</span>`;
    let pill = '';
    if (st.high && st.phase !== 'bidding') {
      pill = `<span class="pill">${st.high.bid} · ${esc(n[st.high.seat])}${st.trump ? ` · <span class="${red(st.trump) ? 'red' : ''}">${SUIT_SYMBOL[st.trump]}</span>` : ''}</span>`;
    } else info += `<span class="sub">جولة ${st.roundNo}</span>`;
    const order = [ui.viewSeat % 2, 1 - (ui.viewSeat % 2)];
    return `${menu}<div class="info">${info}${pill}</div>
      <div class="scores">${order.map((t) => `<span class="chip ${teamCls(t)}"><small>${esc(tn[t])}</small><b>${st.scores[t]}</b></span>`).join('')}</div>`;
  }
  const k = st.contract ? X.CONTRACT_NAME[st.contract] : 'اختيار العقد';
  return `${menu}<div class="info"><b>${cfg.variant === 'complex' ? 'كومبلكس' : 'تركس'}</b><span class="sub">مملكة ${esc(n[st.owner])} · ${st.kingdomsDone + 1}/4</span><span class="pill">${k}</span></div>`;
}

function updateSeat(seat) {
  const r = rel(seat);
  const el = $(`g-s${r}`);
  const a = G().actor(st);
  el.classList.toggle('turn', !!(a && a.seat === seat && !ui.showLast));
  el.classList.toggle('win', !!(ui.showLast && st.lastTrick && st.lastTrick.winner === seat));
  el.style.setProperty('--c', SEAT_COLORS[seat]);
  const name = names()[seat];
  const pn = /لاعب (.)/.exec(name);
  const av = pn ? pn[1]
    : cfg.humans[seat] ? (seat === ui.viewSeat || !cfg.net ? '🙂' : cfg.names[seat].charAt(0))
    : ['🙂', '🦊', '🐼', '🐯'][seat];
  setHTML(el.querySelector('.av'), esc(av));
  setHTML(el.querySelector('.nm'), esc(name));
  const tags = [];
  let bub = '';
  if (cfg.game === 'tarneeb') {
    if (passMode()) tags.push(teamNames()[seat % 2]);
    if (st.dealer === seat) tags.push('موزّع');
    if (st.phase === 'bidding') {
      const b = [...st.bids].reverse().find((x) => x.seat === seat);
      if (b) bub = b.bid ? `${b.bid}` : 'باس';
    } else if (st.high && st.high.seat === seat) tags.push(`<span class="tag hot">طالب ${st.high.bid}</span>`);
    if (st.phase !== 'bidding' && st.phase !== 'trump') tags.push(`لمّات ${st.tricks[seat]}`);
  } else {
    tags.push(`<span class="tag score">${st.scores[seat]}</span>`);
    if (st.owner === seat) tags.push('<span class="tag hot">👑</span>');
    if (st.phase === 'double' && st.doubled && st.doubled.some((d) => d.by === seat)) bub = 'دبل!';
    if (st.phase === 'double' || st.phase === 'play' || (st.phase === 'roundEnd' && st.contract !== 'trex')) {
      const e = X.eaten(st, seat);
      const k = st.contract;
      const plainQ = e.queens - e.doubled.filter((c) => c.r === 12).length;
      const plainK = e.king && !e.doubled.some((c) => c.r === 13);
      if (k === 'ltoosh' || k === 'complex') tags.push(`لمّات ${e.tricks}`);
      if (k === 'dinari') tags.push(`<span class="tag eat"><b class="mc red">${e.diamonds}♦</b></span>`);
      if (k === 'banat') tags.push(`<span class="tag eat">بنات ${plainQ}</span>`);
      if (k === 'sheikh' && plainK) tags.push('<span class="tag eat">الشيخ</span>');
      if (k === 'complex') { // كله بشارة وحدة صغيرة عشان ما تطول
        const bits = [e.diamonds && `<b class="mc red">${e.diamonds}♦</b>`, plainQ && `<b class="mc">${plainQ}Q</b>`, plainK && '<b class="mc red">K♥</b>'].filter(Boolean);
        if (bits.length) tags.push(`<span class="tag eat">${bits.join(' ')}</span>`);
      }
      // المدبّل اللي أكله: بارز
      e.doubled.forEach((c) => tags.push(`<span class="tag dbl-eat"><bdi dir="ltr">${miniCard(c)}×2</bdi></span>`));
      // المدبّل اللي لسا بإيد صاحبه: مكشوف قدّامه
      X.openDoubles(st, seat).forEach((c) => tags.push(`<span class="tag dbl">دبل ${miniCard(c)}</span>`));
    }
    if (st.phase === 'trex') {
      const f = st.finished.indexOf(seat);
      if (f >= 0) tags.push(`<span class="tag hot">خلص ${f + 1}</span>`);
      else if (st.lastMove && st.lastMove.seat === seat && st.lastMove.pass) bub = 'مرّق';
    }
  }
  if (r !== 0 && st.hands) tags.push(`<span class="tag cnt">${st.hands[seat].length}</span>`);
  setHTML(el.querySelector('.tags'), tags.map((t) => (t.startsWith('<span') ? t : `<span class="tag">${t}</span>`)).join(''));
  setHTML(el.querySelector('.bub'), bub ? `<span>${esc(bub)}</span>` : '');
}

const miniCard = (c) => `<b class="mc${red(c.s) ? ' red' : ''}">${rankLabel(c.r)}${SUIT_SYMBOL[c.s]}</b>`;

const hashRot = (id) => { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((h % 13) + 13) % 13 - 6; };

function updateCenter(ev, handBefore) {
  const box = $('g-center');
  let cards = st.trick || [];
  if (ui.showLast && st.lastTrick) cards = st.lastTrick.cards;
  const want = new Map(cards.map((p) => [cid(p.card), p]));
  for (const el of [...box.children]) if (!want.has(el.dataset.id)) el.remove();
  for (const [id, p] of want) {
    let el = box.querySelector(`[data-id="${id}"]`);
    if (!el) {
      el = document.createElement('div');
      el.dataset.id = id;
      el.innerHTML = img(p.card) + (X.doubledCard(st, p.card) ? '<b class="x2" title="مدبّلة">×2</b>' : '');
      el.style.setProperty('--rot', `${hashRot(id)}deg`);
      el.className = `slot r${rel(p.seat)}`;
      box.appendChild(el);
      if (ev && ev.card && cid(ev.card) === id) flyIn(el, handBefore.get(id) || avatarRect(p.seat));
    }
    el.className = `slot r${rel(p.seat)}${ui.showLast && st.lastTrick.winner === p.seat ? ' win' : ''}`;
  }
}

function updateBoard(ev, handBefore) {
  const box = $('g-board');
  if (!box.children.length) {
    box.innerHTML = SUITS.map((s) => `<div class="lane" data-s="${s}"><span class="sym ${red(s) ? 'red' : ''}">${SUIT_SYMBOL[s]}</span><div class="run"></div><span class="empty">بستنّى الشب</span></div>`).join('');
  }
  for (const s of SUITS) {
    const lane = box.querySelector(`[data-s="${s}"]`);
    const run = lane.querySelector('.run');
    const L = st.layout[s];
    lane.classList.toggle('open', !!L);
    const ids = L ? Array.from({ length: L.hi - L.lo + 1 }, (_, i) => s + (L.lo + i)) : [];
    const have = new Set(ids);
    for (const el of [...run.children]) if (!have.has(el.dataset.id)) el.remove();
    ids.forEach((id, i) => {
      let el = run.querySelector(`[data-id="${id}"]`);
      if (!el) {
        el = document.createElement('span');
        el.dataset.id = id;
        el.innerHTML = img({ s, r: Number(id.slice(1)) });
        run.insertBefore(el, run.children[i] || null);
        if (ev && ev.card && cid(ev.card) === id) flyIn(el, handBefore.get(id) || avatarRect(ev.seat), 300);
      }
    });
  }
}

function myLegal(seat) {
  return cfg.game === 'tarneeb' ? T.legalPlays(st, seat) : X.legalPlays(st, seat);
}

function updateHand() {
  const box = $('g-hand');
  if (!st.hands) { box.innerHTML = ''; return; }
  const seat = ui.viewSeat;
  const hidden = passMode() && !ui.ready;
  const a = G().actor(st);
  const myTurn = !hidden && a && a.seat === seat && (a.kind === 'play' || a.kind === 'trex') && !ui.showLast;
  const legal = new Set(myTurn ? myLegal(seat).map(cid) : []);
  const list = hidden
    ? st.hands[seat].map((_, i) => ({ id: 'b' + i, c: null }))
    : sortHand(st.hands[seat], cfg.game === 'tarneeb' ? st.trump : null).map((c) => ({ id: cid(c), c }));

  // الجوال: صفّين ورق كبار (الصف التاني بيغطّي تحت الأول، والزاوية فيها الرقم بتضل ظاهرة)
  // اللابتوب: صف واحد.
  const W = box.clientWidth || 360;
  const n = list.length;
  const two = W < 700 && n > 7;
  // الجوالات القصيرة: الإيد ما بتاخد أكتر من 28% من طول الشاشة، عشان يضل محل للطاولة ولوحة التركس
  const capH = Math.max(60, (innerHeight * 0.28 - 22) / (1.4 * (two ? 1.42 : 1)));
  const cw = Math.round(Math.min(capH, two ? Math.min(118, W * 0.27) : Math.min(124, Math.max(80, W * 0.105))));
  const ch = cw * 1.4;
  const rowGap = Math.round(ch * 0.42);
  box.style.setProperty('--cw', `${cw}px`);
  box.style.height = `${Math.round(ch + (two ? rowGap : 0) + 22)}px`;
  const rows = two ? [list.slice(0, Math.ceil(n / 2)), list.slice(Math.ceil(n / 2))] : [list];
  const pos = new Map();
  rows.forEach((row, ri) => {
    const k = row.length;
    const step = k > 1 ? Math.min(cw * (two ? 0.78 : 0.7), (W - cw - 16) / (k - 1)) : 0;
    const mid = (k - 1) / 2;
    row.forEach((x, i) => pos.set(x.id, {
      x: (i - mid) * step,
      y: two && ri === 0 ? -rowGap : 0,
      r: (i - mid) * (two ? 0.6 : 0.5),
      z: ri * 20 + i + 1,
    }));
  });

  const want = new Set(list.map((x) => x.id));
  for (const el of [...box.children]) if (!want.has(el.dataset.id)) el.remove();
  const dealFrom = ui.dealing && motion() ? $('g-center')?.getBoundingClientRect() : null;
  list.forEach((x, i) => {
    let el = box.querySelector(`[data-id="${x.id}"]`);
    const fresh = !el;
    if (fresh) {
      el = document.createElement('button');
      el.dataset.id = x.id;
      el.dataset.act = 'card';
      el.innerHTML = `<span class="hc-in">${img(x.c)}</span>`;
      if (x.c) el.setAttribute('aria-label', cardName(x.c));
    }
    if (box.children[i] !== el) box.insertBefore(el, box.children[i] || null);
    const p = pos.get(x.id);
    const off = p.r;
    const ok = legal.has(x.id);
    const sel = ui.sel === x.id;
    el.className = `hc${myTurn && !ok ? ' off' : ''}${sel ? ' sel' : ''}${myTurn && ok ? ' ok' : ''}`;
    el.disabled = !ok;
    el.style.zIndex = String(sel ? 99 : p.z);
    el.style.transform = `translate(${p.x.toFixed(1)}px, ${(p.y + (sel ? -Math.round(ch * 0.22) : 0)).toFixed(1)}px) rotate(${p.r.toFixed(2)}deg)`;
    if (fresh && dealFrom) {
      const inner = el.firstChild;
      requestAnimationFrame(() => {
        const b = center(inner.getBoundingClientRect()), f = center(dealFrom);
        inner.animate(
          [{ transform: `translate(${f.x - b.x}px, ${f.y - b.y}px) rotate(${-off * 6}deg) scale(.6)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 420, delay: i * 35, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' },
        );
      });
    }
  });
}

// أول عقد بأول مملكة: صاحبها هو اللي معه سبعة الكبة
const firstKingdom = () => cfg.game === 'trex' && st.kingdomsDone === 0 && st.history.length === 0;

function panelHTML() {
  if (ui.err) return `<div class="msg err">${esc(ui.err)}</div>`;
  if (passMode() && !ui.ready) return '';
  const a = G().actor(st);
  const n = names();
  if (st.phase === 'roundEnd' || st.phase === 'gameOver') return ui.showLast ? '' : `<div class="btns"><button class="primary" data-act="show-result">النتيجة</button></div>`;
  if (!a) return '';
  if (a.seat !== ui.viewSeat || !cfg.humans[a.seat]) {
    const what = { bid: 'بيفكّر بالطلب', trump: 'بيختار الطرنيب', play: 'بيلعب', contract: 'بيختار العقد', double: 'بيقرر الدبل', trex: 'بينزّل' }[a.kind];
    const seven = a.kind === 'contract' && firstKingdom() ? ` (معه 7<span class="red">♥</span>)` : '';
    return `<div class="msg dim">${esc(n[a.seat])}${seven} ${what}<span class="dots"><i></i><i></i><i></i></span></div>`;
  }
  const pick = ui.sel ? 'اضغط عليها كمان مرة لتنزّلها' : null;
  if (cfg.game === 'tarneeb') {
    if (a.kind === 'bid') {
      const min = T.minNextBid(st);
      const bs = [];
      for (let b = 7; b <= 13; b++) bs.push(`<button class="round" data-act="bid" data-v="${b}" ${b < min ? 'disabled' : ''}>${b}</button>`);
      return `<div class="msg">${st.high ? `أعلى طلب <b>${st.high.bid}</b> — بدك تزيد؟` : 'شو طلبك؟'}</div><div class="btns">${bs.join('')}<button data-act="bid" data-v="0">باس</button></div>`;
    }
    if (a.kind === 'trump') {
      return `<div class="msg">رسي عليك الطلب (<b>${st.high.bid}</b>) — اختار الطرنيب</div><div class="btns">${SUITS.map((s) => `<button class="suit-btn" data-act="trump" data-v="${s}"><span class="s ${red(s) ? 'red' : ''}">${SUIT_SYMBOL[s]}</span>${SUIT_NAME[s]}</button>`).join('')}</div>`;
    }
    return `<div class="msg">${pick || 'دورك — اختار ورقة'}</div>`;
  }
  if (a.kind === 'contract') {
    const desc = { ltoosh: 'كل لمّة -15', banat: 'كل بنت -25', dinari: 'كل ديناري -10', sheikh: 'الشيخ -75', trex: '+200 للأول', complex: 'كل العقوبات' };
    return `<div class="msg">${firstKingdom() ? 'معك 7<span class="red">♥</span> — المملكة الأولى إلك. ' : 'مملكتك — '}شوف ورقك واختار العقد</div><div class="btns">${st.left.map((k) => `<button class="contract" data-act="contract" data-v="${k}"><b>${X.CONTRACT_NAME[k]}</b><small>${desc[k]}</small></button>`).join('')}</div>`;
  }
  if (a.kind === 'double') {
    const opts = X.doublable(st, a.seat);
    return `<div class="msg">بدك تدبّل؟</div><div class="btns">${opts.map((c) => `<button data-act="dbl" data-v="${cid(c)}" class="${ui.dbl.includes(cid(c)) ? 'on' : ''}">${ui.dbl.includes(cid(c)) ? '✓ ' : ''}${esc(cardName(c))}</button>`).join('')}<button class="primary" data-act="dbl-ok">${ui.dbl.length ? 'دبّل' : 'بلا دبل'}</button></div>`;
  }
  if (a.kind === 'trex') {
    if (!X.trexMoves(st, a.seat).length) return '<div class="msg dim">ما معك ورقة بتنزل — بنمرّق عنك</div>';
    return `<div class="msg">${pick || 'دورك — نزّل شب أو ورقة جنب الموجود'}</div>`;
  }
  return `<div class="msg">${pick || 'دورك — اختار ورقة'}</div>`;
}

// ───── النوافذ ─────
const sheet = (title, body, btns = '<button class="primary" data-act="close">تمام</button>', cls = '') =>
  `<div class="modal" data-act="close-bg"><div class="sheet ${cls}" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${title}</h2>${body}<div class="btns">${btns}</div></div></div>`;

function modalHTML() {
  if (ui.modal) return ui.modal();
  if (ui.screen !== 'game' || !st) return '';
  if (passMode() && !ui.ready) {
    const n = cfg.names[ui.viewSeat];
    return `<div class="modal cover"><div class="sheet center-sheet"><div class="big-ico">🔄</div><h2>دور ${esc(n)}</h2><p>مرّر الجهاز لـ${esc(n)} وما حدا يطّلع 😄</p><div class="btns"><button class="primary" data-act="ready">أنا ${esc(n)}، ورجيني ورقي</button></div></div></div>`;
  }
  if ((st.phase === 'roundEnd' || st.phase === 'gameOver') && !ui.showLast && !ui.hideResult) return resultHTML();
  return '';
}

function resultHTML() {
  const n = names();
  const over = st.phase === 'gameOver';
  const guest = cfg.net === 'guest';
  const nextBtn = over
    ? (guest ? '<span class="hint">بستنّى صاحب الغرفة يبلّش لعبة جديدة…</span>' : '<button class="primary" data-act="again">لعبة جديدة</button>') + '<button data-act="home">الرئيسية</button>'
    : `<button class="primary" data-act="next">${cfg.game === 'tarneeb' ? 'الجولة الجاية' : 'العقد الجاي'}</button>`;
  const btns = nextBtn + '<button data-act="log">الحساب</button><button class="ghost" data-act="hide-result">شوف الطاولة</button>';
  if (cfg.game === 'tarneeb') {
    const r = st.lastRound;
    const tn = teamNames();
    const title = over ? `🏆 ${esc(tn[st.winner])} ربحوا!` : (r.made ? '✓ جابوها' : '✗ ما جابوها');
    const order = [ui.viewSeat % 2, 1 - (ui.viewSeat % 2)];
    const body = `<p class="lead">${esc(n[r.bidder])} طلب <b>${r.bid}</b> ${SUIT_SYMBOL[r.trump]} وجاب فريقه <b>${r.tricks[r.bidder % 2]}</b> لمّات</p>
      <div class="score-row">${order.map((t) => `<div class="sc ${teamCls(t)}"><small>${esc(tn[t])}</small><b>${st.scores[t]}</b><span>${num(r.points[t])}</span></div>`).join('')}</div>
      <p class="hint center">بنخلص على ${st.target}</p>`;
    return sheet(title, body, btns, over ? 'win-sheet' : '');
  }
  const r = st.lastRound;
  const best = Math.max(...st.scores);
  const title = over ? `🏆 ${esc(n[st.scores.indexOf(best)])} ربح!` : `خلص ${X.CONTRACT_NAME[r.contract]}`;
  const rows = [0, 1, 2, 3].map((p) => `<tr><td>${esc(n[p])}</td><td class="n">${num(r.points[p])}</td><td class="n"><b>${st.scores[p]}</b></td></tr>`).join('');
  return sheet(title, `<table><tr><th></th><th>هالعقد</th><th>المجموع</th></tr>${rows}</table>`, btns, over ? 'win-sheet' : '');
}

function logModal() {
  const n = names();
  if (cfg.game === 'tarneeb') {
    const tn = teamNames();
    const rows = st.history.map((h) => `<tr><td>${h.round}</td><td>${esc(n[h.bidder])} ${h.bid} ${SUIT_SYMBOL[h.trump]}</td><td class="n">${h.tricks[0]}–${h.tricks[1]}</td><td class="n">${num(h.points[0])}</td><td class="n">${num(h.points[1])}</td></tr>`).join('');
    return sheet('الحساب', `<table><tr><th>#</th><th>الطلب</th><th>لمّات</th><th>${tn[0]}</th><th>${tn[1]}</th></tr>${rows}<tr><th colspan="3">المجموع</th><th class="n">${st.scores[0]}</th><th class="n">${st.scores[1]}</th></tr></table>`);
  }
  const rows = st.history.map((h) => `<tr><td>${X.CONTRACT_NAME[h.contract]}<br><small>${esc(n[h.owner])}</small></td>${h.points.map((p) => `<td class="n">${num(p)}</td>`).join('')}</tr>`).join('');
  return sheet('الحساب', `<table><tr><th>العقد</th>${n.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${rows}<tr><th>المجموع</th>${st.scores.map((s) => `<th class="n">${s}</th>`).join('')}</tr></table>`);
}

function menuModal() {
  const msg = !cfg.net ? 'اللعبة محفوظة على الجهاز، وبتقدر تكمّلها بعدين من الرئيسية.'
    : cfg.net === 'host' ? 'إنت صاحب الغرفة: إذا رحت عالرئيسية بتسكّر الغرفة عند الكل.' : 'إذا رحت عالرئيسية بتطلع من الغرفة والكمبيوتر بيكمّل محلك.';
  return sheet('القائمة', `<p>${msg}</p>`,
    `${updateReady ? '<button data-act="update">✨ حدّث للنسخة الجديدة</button>' : ''}<button data-act="log">الحساب</button><button data-act="rules">القواعد</button><button data-act="home">الرئيسية</button><button class="primary" data-act="close">رجوع للعب</button>`);
}

function closeModal() { ui.modal = null; ui.screen === 'game' ? update() : render(); }

function goHome() {
  clearTimeout(timer);
  if (cfg && cfg.net === 'host') closeRoom();
  if (net.host || net.pc) leaveRoom();
  if (ui.screen === 'lobby') closeRoom();
  if (cfg && cfg.net) { cfg = null; st = null; }
  ui.modal = null; ui.invite = null; ui.screen = 'home';
  if (updateReady && !busy()) return location.reload(); // رجعت عالرئيسية: وقت مناسب للتحديث
  render();
}

// ───── الأحداث ─────
$app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const d = t.dataset;
  switch (d.act) {
    case 'close-bg': if (e.target === t && ui.modal && ui.modal !== inviteModal) closeModal(); return;
    case 'close': return closeModal();
    case 'rules': ui.modal = () => sheet('القواعد', RULES_HTML); return ui.screen === 'game' ? update() : render();
    case 'menu': ui.modal = menuModal; return update();
    case 'log': ui.modal = logModal; return update();
    case 'show-result': ui.hideResult = false; return update();
    case 'hide-result': ui.hideResult = true; return update();
    case 'home': return goHome();
    case 'resume': return resume();
    case 'install': return install();
    case 'update': return doUpdate();
    case 'setup':
      ui.setup = { game: d.game, variant: d.variant || null, target: prefs.target, doubling: prefs.doubling, humans: prefs.humans };
      ui.screen = 'setup'; return render();
    case 'opt': {
      if ($('my-name')) prefs.name = cleanName($('my-name').value);
      ui.setup[d.k] = d.v === 'true' ? true : d.v === 'false' ? false : Number(d.v);
      return render();
    }
    case 'start':
      prefs = { ...prefs, target: ui.setup.target, doubling: ui.setup.doubling, humans: ui.setup.humans };
      store.set(PREF_KEY, prefs);
      return startGame(ui.setup);
    case 'again':
      ui.modal = null; ui.hideResult = false;
      if (cfg.net === 'host') { ui.lobby = { ...ui.lobby }; return startNetGame(); }
      return startGame({ game: cfg.game, variant: cfg.variant, target: cfg.target, doubling: cfg.doubling, humans: humanCount() });
    case 'ready': ui.ready = true; ui.dealing = true; return go();
    // الشبكة
    case 'net': if (ui.screen === 'lobby') closeRoom(); leaveRoom(); ui.screen = 'net'; return render();
    case 'net-setup':
      ui.setup = { game: d.game, variant: d.variant || null, target: prefs.target, doubling: prefs.doubling, net: true };
      ui.screen = 'setup'; return render();
    case 'net-open': return openRoom();
    case 'net-close': closeRoom(); ui.screen = 'net'; return render();
    case 'net-start': cancelInvite(); return startNetGame();
    case 'net-join': return openJoin();
    case 'invite': return startInvite(Number(d.seat));
    case 'room-retry': return startSignal();
    case 'join-code': return guestJoinCode();
    case 'join-scan': ui.join = { ...ui.join, name: cleanName($('my-name')?.value) || ui.join.name, step: 'scan', err: '' }; return render();
    case 'kick': {
      const s = Number(d.seat);
      const p = net.peers[s];
      if (p) { p.link.send({ t: 'bye' }); p.gone = true; p.link.close(); net.peers[s] = null; }
      sendLobby(); return render();
    }
    case 'inv-cancel': cancelInvite(); return render();
    case 'inv-scan': if (ui.invite) ui.invite = { ...ui.invite, step: 'scan' }; return render();
    case 'paste-ok': {
      const v = ($('paste')?.value || '').trim();
      if (v) onScanned(v);
      return;
    }
    case 'copy': {
      const ta = document.querySelector('.code-text');
      if (!ta) return;
      ta.select();
      (navigator.clipboard ? navigator.clipboard.writeText(ta.value) : Promise.reject()).then(() => toast('انسخ ✓'), () => { try { document.execCommand('copy'); toast('انسخ ✓'); } catch { /* */ } });
      return;
    }
    // اللعب
    case 'bid': return dispatch({ k: 'bid', v: Number(d.v) });
    case 'trump': return dispatch({ k: 'trump', v: d.v });
    case 'contract': return dispatch({ k: 'contract', v: d.v });
    case 'dbl': ui.dbl = ui.dbl.includes(d.v) ? ui.dbl.filter((x) => x !== d.v) : [...ui.dbl, d.v]; return update();
    case 'dbl-ok': {
      const cards = X.doublable(st, ui.viewSeat).filter((c) => ui.dbl.includes(cid(c)));
      ui.dbl = [];
      return dispatch({ k: 'double', cards });
    }
    case 'next': ui.hideResult = false; return dispatch({ k: 'next' });
    case 'card': {
      if (t.disabled) return;
      if (ui.sel !== d.id) { ui.sel = d.id; ui.err = ''; return update(); }
      const c = st.hands[ui.viewSeat].find((x) => cid(x) === d.id);
      return dispatch({ k: 'play', card: c }, { seat: ui.viewSeat, card: c });
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.modal && ui.modal !== inviteModal) closeModal();
  if (e.key === 'Enter' && e.target && (e.target.id === 'room-code' || e.target.id === 'my-name') && ui.screen === 'join' && ui.join && ui.join.step === 'code') guestJoinCode();
});

let resizeT = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { if (ui.screen === 'game') { updateHand(); fitBoard(); } }, 120);
});

// ───── البداية ─────
if (FAST) window.__shadda = { ui: () => ui, st: () => st, cfg: () => cfg, go: () => go(), net }; // للفحص الآلي بس
render();
(window.requestIdleCallback || ((f) => setTimeout(f, 300)))(() => preloadAll());

// ───── التحديث التلقائي ─────
// لما تنزل نسخة جديدة: إذا إنت مش بنص لعبة بنحدّث على طول، وإلا بنطلّع زر «حدّث» وإنت بتقرر.
let updateReady = false;
const busy = () => !(ui.screen === 'home' || (ui.screen === 'setup' && !ui.setup?.net)) || !!(net.host || net.pc);
function doUpdate() {
  if (cfg && cfg.net && st && st.phase !== 'gameOver' && !confirm('التحديث رح يطلّعك من الغرفة. بدك تحدّث هلّق؟')) return;
  location.reload();
}
function onUpdate() {
  if (!busy()) return location.reload();
  updateReady = true;
  if ($('upd')) return;
  const b = document.createElement('div');
  b.id = 'upd'; b.className = 'update-bar'; b.setAttribute('role', 'status');
  b.innerHTML = '<span>✨ في نسخة جديدة</span><button class="go">حدّث</button><button class="x" aria-label="بعدين">✕</button>';
  b.querySelector('.go').onclick = doUpdate;
  b.querySelector('.x').onclick = () => b.remove(); // بتضل بالقائمة
  document.body.appendChild(b);
  if (ui.modal === menuModal) update();
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  let ctrl = navigator.serviceWorker.controller; // أول تنزيل للعبة (ما في نسخة قبلها) مش تحديث
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    const was = ctrl;
    ctrl = navigator.serviceWorker.controller;
    if (was && !updateReady) onUpdate();
  });
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then((reg) => {
    // التطبيق بيضل مفتوح بالخلفية أيام: كل ما يرجع قدامك بنشيّك إذا في نسخة جديدة
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(() => {}));
}
