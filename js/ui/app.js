// الواجهة: بتعرض الحالة وبتنادي منطق اللعبة. ما في أي طلب للنت ولا تتبع.
import { cardURL } from '../cards/art.js';
import { SUIT_NAME, SUIT_SYMBOL, SUITS, sortHand, cid } from '../core/cards.js';
import * as T from '../games/tarneeb.js';
import * as X from '../games/trex.js';
import * as TA from '../ai/tarneebAI.js';
import * as XA from '../ai/trexAI.js';
import { RULES_HTML } from './rules.js';

const SAVE_KEY = 'shadda.save.v1';
const PREF_KEY = 'shadda.prefs.v1';
// ?fast للفحص الآلي بس: بيسرّع الكمبيوتر.
const FAST = new URLSearchParams(location.search).has('fast');
const BOT_DELAY = FAST ? 20 : 650;
const TRICK_PAUSE = FAST ? 30 : 1100;
const $app = document.getElementById('app');

const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* التخزين مقفول: بنكمّل بدونه */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* */ } },
};

let prefs = { target: 31, doubling: true, humans: 1, ...(store.get(PREF_KEY) || {}) };
let cfg = null;
let st = null;
let ui = { screen: 'home', setup: null, sel: null, showLast: false, viewSeat: 0, ready: true, dbl: [], modal: null, err: '', enterId: null };
let timer = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => (n > 0 ? '+' + n : String(n));
const img = (c, cls = '') => `<img src="${cardURL(c)}" alt="${c ? esc(cardName(c)) : 'ورقة مقلوبة'}" class="${cls}" draggable="false">`;
const RANK_AR = { 11: 'شب', 12: 'بنت', 13: 'شيخ', 14: 'آص' };
const cardName = (c) => `${RANK_AR[c.r] || c.r} ${SUIT_NAME[c.s]}`;
const G = () => (cfg.game === 'tarneeb' ? T : X);
const rel = (seat) => (seat - ui.viewSeat + 4) % 4;
const humanCount = () => cfg.humans.filter(Boolean).length;

// ───── الأسماء والمقاعد ─────
function seatNames(game, humans) {
  const n = humans.filter(Boolean).length;
  if (n === 1) return game === 'tarneeb' ? ['أنت', 'اليمين', 'شريكك', 'اليسار'] : ['أنت', 'اليمين', 'المقابل', 'اليسار'];
  let h = 0;
  return humans.map((isH) => (isH ? `لاعب ${['١', '٢', '٣', '٤'][h++]}` : 'كمبيوتر'));
}
function humanSeats(n) {
  // لاعبين اتنين بالطرنيب بيكونوا شركاء (0 و2).
  return [[true, false, false, false], [true, false, true, false], [true, true, true, false], [true, true, true, true]][n - 1];
}

const teamNames = () => (humanCount() === 1 ? ['نحنا', 'هم'] : ['فريق أ', 'فريق ب']);

// ───── حفظ واسترجاع ─────
function save() {
  if (!st || st.phase === 'gameOver') return store.del(SAVE_KEY);
  store.set(SAVE_KEY, { cfg, st, viewSeat: ui.viewSeat });
}

function startGame(setup) {
  const humans = humanSeats(setup.humans);
  cfg = { game: setup.game, variant: setup.variant, humans, names: seatNames(setup.game, humans), target: setup.target, doubling: setup.doubling };
  st = setup.game === 'tarneeb'
    ? T.newTarneeb({ target: setup.target, dealer: 3 })
    : X.newTrex({ variant: setup.variant, doubling: setup.doubling, owner: 0 });
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: 0, ready: setup.humans === 1, dbl: [], modal: null, err: '' };
  save();
  go();
}

function resume() {
  const s = store.get(SAVE_KEY);
  if (!s || !s.cfg || !s.st) return;
  cfg = s.cfg; st = s.st;
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: s.viewSeat || 0, ready: humanCount() === 1, dbl: [], modal: null, err: '' };
  go();
}

// ───── تنفيذ حركة ─────
function apply(ns, playedSeat = null) {
  const completed = ns.lastTrick && ns.lastTrick !== st.lastTrick;
  ui.enterId = playedSeat !== null ? playedSeat : null;
  st = ns;
  ui.sel = null; ui.err = '';
  save();
  if (completed) {
    // بنوقف شوي عشان الكل يشوف اللمّة كاملة ومين أكلها
    ui.showLast = true;
    clearTimeout(timer);
    render();
    timer = setTimeout(() => { ui.showLast = false; ui.enterId = null; go(); }, TRICK_PAUSE);
    return;
  }
  go();
}

function act(fn, seat) {
  try { apply(fn(), seat); } catch (e) { ui.err = 'ما بتزبط هالحركة'; render(); console.warn(e); }
}

// الحلقة: بترسم، وإذا الدور لكمبيوتر بتخليه يلعب بعد شوي.
function go() {
  clearTimeout(timer);
  render();
  if (ui.screen !== 'game' || ui.showLast || !st) return;
  const a = G().actor(st);
  if (!a) return;
  if (cfg.humans[a.seat]) {
    if (humanCount() > 1 && a.seat !== ui.viewSeat) {
      ui.viewSeat = a.seat; ui.ready = false; ui.sel = null; save(); render();
    }
    if (cfg.game === 'trex' && a.kind === 'trex' && ui.ready && !X.trexMoves(st, a.seat).length) {
      // ما معك ورقة بتنزل: بنمرّق عنك بعد لحظة عشان تشوف شو صار
      timer = setTimeout(() => act(() => X.trexPass(st, a.seat), null), FAST ? 20 : 900);
    }
    return;
  }
  timer = setTimeout(botStep, BOT_DELAY);
}

function botStep() {
  const a = G().actor(st);
  if (!a || cfg.humans[a.seat]) return;
  const s = a.seat;
  if (cfg.game === 'tarneeb') {
    if (a.kind === 'bid') return act(() => T.placeBid(st, s, TA.aiBid(st, s)));
    if (a.kind === 'trump') return act(() => T.chooseTrump(st, s, TA.aiTrump(st, s)));
    return act(() => T.playCard(st, s, TA.aiPlay(st, s)), s);
  }
  if (a.kind === 'contract') return act(() => X.chooseContract(st, s, XA.aiContract(st, s)));
  if (a.kind === 'double') return act(() => X.declareDoubles(st, s, XA.aiDoubles(st, s)));
  if (a.kind === 'play') return act(() => X.playCard(st, s, XA.aiPlay(st, s)), s);
  const c = XA.aiTrex(st, s);
  return act(() => (c ? X.trexPlay(st, s, c) : X.trexPass(st, s)), s);
}

// ───── الرسم ─────
function render() {
  if (ui.screen === 'home') $app.innerHTML = homeHTML();
  else if (ui.screen === 'setup') $app.innerHTML = setupHTML();
  else $app.innerHTML = gameHTML();
  if (ui.modal) $app.insertAdjacentHTML('beforeend', ui.modal());
}

function homeHTML() {
  const saved = store.get(SAVE_KEY);
  const what = saved && saved.cfg ? (saved.cfg.game === 'tarneeb' ? 'طرنيب' : saved.cfg.variant === 'complex' ? 'تركس كومبلكس' : 'تركس ممالك') : '';
  return `<div class="home">
    <div class="logo"><div class="fan">${[{ s: 'S', r: 11 }, { s: 'H', r: 13 }, { s: 'D', r: 11 }, { s: 'C', r: 12 }].map((c) => img(c)).join('')}</div>
      <h1>شدّة أنمي</h1><p>طرنيب وتركس — بتشتغل بدون نت</p></div>
    ${saved && saved.cfg ? `<button class="big-btn primary" data-act="resume">كمّل اللعبة<small>${what} — من وين ما وقفت</small></button>` : ''}
    <button class="big-btn" data-act="setup" data-game="tarneeb">طرنيب<small>4 لاعبين، فريقين متقابلين، مزايدة وطرنيب</small></button>
    <button class="big-btn" data-act="setup" data-game="trex" data-variant="kingdoms">تركس ممالك<small>فرادى، 4 ممالك × 5 عقود</small></button>
    <button class="big-btn" data-act="setup" data-game="trex" data-variant="complex">تركس كومبلكس<small>فرادى، 4 ممالك × عقدين: كومبلكس وتركس</small></button>
    <button class="link-btn" data-act="rules">القواعد</button>
  </div>`;
}

function seg(name, value, options) {
  return `<div class="seg" role="group">${options.map(([v, label]) => `<button data-act="opt" data-k="${name}" data-v="${v}" aria-pressed="${String(v) === String(value)}">${label}</button>`).join('')}</div>`;
}

function setupHTML() {
  const s = ui.setup;
  const title = s.game === 'tarneeb' ? 'طرنيب' : s.variant === 'complex' ? 'تركس كومبلكس' : 'تركس ممالك';
  const pass = s.humans > 1;
  return `<div class="home setup">
    <h2>${title}</h2>
    ${s.game === 'tarneeb' ? `<div class="field"><span class="lbl">بنخلص على كم؟</span>${seg('target', s.target, [[31, '31'], [62, '62']])}</div>`
    : `<div class="field"><span class="lbl">الدبل على البنات والشيخ</span>${seg('doubling', s.doubling, [[true, 'في دبل'], [false, 'بدون دبل']])}</div>`}
    <div class="field"><span class="lbl">مين بيلعب؟</span>${seg('humans', s.humans, [[1, 'أنا ضد الكمبيوتر'], [2, '2 لاعبين'], [3, '3 لاعبين'], [4, '4 لاعبين']])}
      <div class="hint">${pass ? `جهاز واحد بيتمرّر: ${s.humans} لاعبين على نفس الجوال${s.game === 'tarneeb' && s.humans === 2 ? ' (شركاء)' : ''}، والباقي كمبيوتر. قبل كل دور بتطلع شاشة "مرّر الجهاز" عشان ما حدا يشوف ورق غيره.` : 'إنت تحت، و3 خصوم كمبيوتر.'}</div></div>
    <button class="big-btn primary" data-act="start">يلا نلعب</button>
    <button class="link-btn" data-act="home">رجوع</button>
  </div>`;
}

function gameHTML() {
  const view = ui.viewSeat;
  const hideHand = humanCount() > 1 && !ui.ready;
  return `<div class="game">
    <div class="bar"><button class="icon-btn" data-act="menu" aria-label="القائمة">☰</button>${barHTML()}</div>
    <div class="table">${[1, 2, 3, 0].map((s) => seatHTML((view + s) % 4)).join('')}${cfg.game === 'trex' && st.phase === 'trex' ? boardHTML() : trickHTML()}</div>
    <div class="panel">${panelHTML()}</div>
    ${handHTML(view, hideHand)}
  </div>`;
}

function barHTML() {
  const n = cfg.names;
  if (cfg.game === 'tarneeb') {
    const us = st.scores[0], them = st.scores[1];
    let info = `<b>طرنيب</b> — لـ${st.target}`;
    if (st.high && st.phase !== 'bidding') info += `<br>الطلب ${st.high.bid} (${esc(n[st.high.seat])})${st.trump ? ` — الطرنيب <span class="${st.trump === 'H' || st.trump === 'D' ? 'red' : ''}">${SUIT_SYMBOL[st.trump]}</span> ${SUIT_NAME[st.trump]}` : ''}`;
    else info += `<br>الجولة ${st.roundNo}`;
    const [tA, tB] = teamNames();
    return `<div class="info">${info}</div><div class="scores"><span class="chip us">${esc(tA)} <b>${us}</b></span><span class="chip them">${esc(tB)} <b>${them}</b></span></div>`;
  }
  const k = st.contract ? X.CONTRACT_NAME[st.contract] : 'اختيار العقد';
  return `<div class="info"><b>${cfg.variant === 'complex' ? 'تركس كومبلكس' : 'تركس'}</b> — مملكة ${esc(n[st.owner])} (${st.kingdomsDone + 1}/4)<br>العقد: <b>${k}</b></div>`;
}

function seatHTML(seat) {
  const r = rel(seat);
  const a = G().actor(st);
  const turn = a && a.seat === seat && !ui.showLast;
  const tags = [];
  if (cfg.game === 'tarneeb') {
    if (humanCount() > 1) tags.push(teamNames()[seat % 2]);
    if (st.dealer === seat) tags.push('موزّع');
    if (st.phase === 'bidding') {
      const b = [...st.bids].reverse().find((x) => x.seat === seat);
      if (b) tags.push(b.bid ? `طلب ${b.bid}` : 'باس');
    } else if (st.high && st.high.seat === seat) tags.push(`<span class="tag hot">طالب ${st.high.bid}</span>`);
    if (st.phase === 'play' || st.phase === 'roundEnd' || st.phase === 'gameOver') tags.push(`لمّات ${st.tricks[seat]}`);
  } else {
    tags.push(`<b>${st.scores[seat]}</b>`);
    if (st.owner === seat) tags.push('<span class="tag hot">المملكة</span>');
    if (st.phase === 'play') tags.push(`لمّات ${st.tricks[seat]}`);
    if (st.doubled && st.doubled.some((d) => d.by === seat)) tags.push('دبّل');
    if (st.phase === 'trex') {
      const f = st.finished.indexOf(seat);
      if (f >= 0) tags.push(`<span class="tag hot">خلص ${f + 1}</span>`);
      else if (st.lastMove && st.lastMove.seat === seat && st.lastMove.pass) tags.push('مرّق');
    }
  }
  if (r !== 0 && st.hands) tags.push(`${st.hands[seat].length} ورقة`);
  return `<div class="seat p${r}${turn ? ' turn' : ''}"><div class="nm">${esc(cfg.names[seat])}</div><div class="tags">${tags.map((t) => (t.startsWith('<span') ? t : `<span class="tag">${t}</span>`)).join('')}</div></div>`;
}

function trickHTML() {
  let cards = st.trick || [];
  let win = null;
  if (ui.showLast && st.lastTrick) { cards = st.lastTrick.cards; win = st.lastTrick.winner; }
  return `<div class="center" aria-live="polite">${cards.map((p, i) => {
    const r = rel(p.seat);
    const isNew = !ui.showLast && i === cards.length - 1 && ui.enterId === p.seat;
    return `<div class="slot r${r}${win === p.seat ? ' win' : ''}${isNew ? ` enter` : ''}">${img(p.card)}</div>`;
  }).join('')}</div>`;
}

function boardHTML() {
  return `<div class="board">${SUITS.map((s) => {
    const L = st.layout[s];
    const run = L ? Array.from({ length: L.hi - L.lo + 1 }, (_, i) => img({ s, r: L.lo + i })).join('') : '<span class="empty">بستنّى الشب</span>';
    return `<div class="row"><span class="sym ${s === 'H' || s === 'D' ? 'red' : ''}">${SUIT_SYMBOL[s]}</span><div class="run">${run}</div></div>`;
  }).join('')}</div>`;
}

function myLegal(seat) {
  if (cfg.game === 'tarneeb') return T.legalPlays(st, seat);
  return X.legalPlays(st, seat);
}

function handHTML(seat, hidden) {
  if (!st.hands) return '';
  if (hidden) return `<div class="hand" aria-label="الورق مخفي">${st.hands[seat].map(() => `<span class="card">${img(null)}</span>`).join('')}</div>`;
  const hand = sortHand(st.hands[seat], cfg.game === 'tarneeb' ? st.trump : null);
  const a = G().actor(st);
  const myTurn = a && a.seat === seat && (a.kind === 'play' || a.kind === 'trex') && !ui.showLast && !hidden;
  const legal = myTurn ? myLegal(seat).map(cid) : [];
  return `<div class="hand${hidden ? ' hidden' : ''}" aria-label="ورقك">${hand.map((c) => {
    const id = cid(c);
    const ok = legal.includes(id);
    const cls = `card${myTurn && !ok ? ' off' : ''}${ui.sel === id ? ' sel' : ''}`;
    return `<button class="${cls}" data-act="card" data-id="${id}" ${ok ? '' : 'disabled'} aria-label="${esc(cardName(c))}">${img(c)}</button>`;
  }).join('')}</div>`;
}

function panelHTML() {
  if (ui.err) return `<div class="msg err">${esc(ui.err)}</div>`;
  const a = G().actor(st);
  const n = cfg.names;
  if (humanCount() > 1 && !ui.ready) {
    return `<div class="msg">دور <b>${esc(n[ui.viewSeat])}</b> — مرّر الجهاز إله</div><div class="btns"><button class="primary" data-act="ready">أنا ${esc(n[ui.viewSeat])}، ورجيني ورقي</button></div>`;
  }
  if (st.phase === 'roundEnd' || st.phase === 'gameOver') {
    if (ui.showLast) return '<div class="msg">…</div>';
    return roundEndHTML();
  }
  if (!a) return '';
  if (!cfg.humans[a.seat]) {
    const what = { bid: 'بيفكّر بالطلب', trump: 'بيختار الطرنيب', play: 'بيلعب', contract: 'بيختار العقد', double: 'بيقرر الدبل', trex: 'بينزّل' }[a.kind];
    return `<div class="msg">${esc(n[a.seat])} ${what}…</div>`;
  }
  if (a.seat !== ui.viewSeat) return '';
  if (cfg.game === 'tarneeb') {
    if (a.kind === 'bid') {
      const min = T.minNextBid(st);
      const bs = [];
      for (let b = 7; b <= 13; b++) bs.push(`<button data-act="bid" data-v="${b}" ${b < min ? 'disabled' : ''}>${b}</button>`);
      return `<div class="msg">${st.high ? `أعلى طلب ${st.high.bid} — بدك تزيد؟` : 'شو طلبك؟'}</div><div class="btns">${bs.join('')}<button data-act="bid" data-v="0">باس</button></div>`;
    }
    if (a.kind === 'trump') {
      return `<div class="msg">رسي عليك الطلب (${st.high.bid}) — اختار الطرنيب</div><div class="btns">${SUITS.map((s) => `<button class="suit-btn" data-act="trump" data-v="${s}"><span class="s ${s === 'H' || s === 'D' ? 'red' : ''}">${SUIT_SYMBOL[s]}</span>${SUIT_NAME[s]}</button>`).join('')}</div>`;
    }
    return `<div class="msg">${ui.sel ? 'اضغط عليها كمان مرة لتنزّلها' : 'دورك — اختار ورقة (الباهتة ممنوعة)'}</div>`;
  }
  if (a.kind === 'contract') {
    const desc = { ltoosh: 'كل لمّة -15', banat: 'كل بنت -25', dinari: 'كل ديناري -10', sheikh: 'شيخ الكبة -75', trex: '+200 للأول', complex: 'كل العقوبات مع بعض' };
    return `<div class="msg">مملكتك — اختار العقد (شوف ورقك تحت)</div><div class="btns">${st.left.map((k) => `<button data-act="contract" data-v="${k}">${X.CONTRACT_NAME[k]}<br><small>${desc[k]}</small></button>`).join('')}</div>`;
  }
  if (a.kind === 'double') {
    const opts = X.doublable(st, a.seat);
    return `<div class="msg">بدك تدبّل؟ (إذا أكلها غيرك بتاخد نصها، وإذا أكلتها إنت بتنضاعف عليك)</div><div class="btns">${opts.map((c) => `<button data-act="dbl" data-v="${cid(c)}" class="${ui.dbl.includes(cid(c)) ? 'on' : ''}">${ui.dbl.includes(cid(c)) ? '✓ ' : ''}${esc(cardName(c))}</button>`).join('')}<button class="primary" data-act="dbl-ok">${ui.dbl.length ? 'دبّل' : 'بلا دبل'}</button></div>`;
  }
  if (a.kind === 'trex') {
    if (!X.trexMoves(st, a.seat).length) return '<div class="msg">ما معك ورقة بتنزل — بنمرّق عنك</div>';
    return `<div class="msg">${ui.sel ? 'اضغط عليها كمان مرة لتنزّلها' : 'دورك — نزّل شب أو ورقة جنب الموجود'}</div>`;
  }
  return `<div class="msg">${ui.sel ? 'اضغط عليها كمان مرة لتنزّلها' : 'دورك — اختار ورقة (الباهتة ممنوعة)'}</div>`;
}

function roundEndHTML() {
  const n = cfg.names;
  const over = st.phase === 'gameOver';
  if (cfg.game === 'tarneeb') {
    const r = st.lastRound;
    const [tA, tB] = teamNames();
    const head = over ? `<b>${st.winner === 0 ? `${esc(tA)} ربحوا` : `${esc(tB)} ربحوا`}! 🎉</b>` : `${esc(n[r.bidder])} طلب ${r.bid} و${r.made ? 'جابها ✓' : 'ما جابها ✗'}`;
    return `<div class="msg">${head} — ${esc(tA)} ${num(r.points[0])}، ${esc(tB)} ${num(r.points[1])}</div><div class="btns">${over ? '<button class="primary" data-act="again">لعبة جديدة</button><button data-act="home">الرئيسية</button>' : '<button class="primary" data-act="next">الجولة الجاية</button>'}<button data-act="log">الحساب</button></div>`;
  }
  const r = st.lastRound;
  const best = Math.max(...st.scores);
  const head = over ? `<b>${esc(n[st.scores.indexOf(best)])} ربح بـ${best}! 🎉</b>` : `خلص ${X.CONTRACT_NAME[r.contract]}:`;
  return `<div class="msg">${head} ${[0, 1, 2, 3].map((p) => `${esc(n[p])} ${num(r.points[p])}`).join('، ')}</div><div class="btns">${over ? '<button class="primary" data-act="again">لعبة جديدة</button><button data-act="home">الرئيسية</button>' : '<button class="primary" data-act="next">العقد الجاي</button>'}<button data-act="log">الحساب</button></div>`;
}

// ───── نوافذ ─────
const sheet = (title, body, btns = '<button class="primary" data-act="close">تمام</button>') =>
  () => `<div class="modal" data-act="close-bg"><div class="sheet" role="dialog" aria-modal="true" aria-label="${esc(title)}"><h2>${esc(title)}</h2>${body}<div class="btns">${btns}</div></div></div>`;

function logModal() {
  const n = cfg.names;
  if (cfg.game === 'tarneeb') {
    const rows = st.history.map((h) => `<tr><td>${h.round}</td><td>${esc(n[h.bidder])} ${h.bid} ${SUIT_SYMBOL[h.trump]}</td><td>${h.tricks[0]}–${h.tricks[1]}</td><td class="n">${num(h.points[0])}</td><td class="n">${num(h.points[1])}</td></tr>`).join('');
    return sheet('الحساب', `<table><tr><th>#</th><th>الطلب</th><th>لمّات</th><th>${teamNames()[0]}</th><th>${teamNames()[1]}</th></tr>${rows}<tr><th colspan="3">المجموع</th><th class="n">${st.scores[0]}</th><th class="n">${st.scores[1]}</th></tr></table>`);
  }
  const rows = st.history.map((h) => `<tr><td>${X.CONTRACT_NAME[h.contract]}<br><small>${esc(n[h.owner])}</small></td>${h.points.map((p) => `<td class="n">${num(p)}</td>`).join('')}</tr>`).join('');
  return sheet('الحساب', `<table><tr><th>العقد</th>${n.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${rows}<tr><th>المجموع</th>${st.scores.map((s) => `<th class="n">${s}</th>`).join('')}</tr></table>`);
}

const menuModal = () => sheet('القائمة', '<p>اللعبة محفوظة على الجهاز، وبتقدر تكمّلها بعدين من الرئيسية.</p>',
  '<button data-act="log">الحساب</button><button data-act="rules">القواعد</button><button data-act="home">الرئيسية</button><button class="primary" data-act="close">رجوع للعب</button>');

// ───── الأحداث ─────
$app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const d = t.dataset;
  switch (d.act) {
    case 'close-bg': if (e.target === t) { ui.modal = null; render(); } return;
    case 'close': ui.modal = null; return render();
    case 'rules': ui.modal = sheet('القواعد', RULES_HTML); return render();
    case 'menu': ui.modal = menuModal(); return render();
    case 'log': ui.modal = logModal(); return render();
    case 'home': clearTimeout(timer); ui.modal = null; ui.screen = 'home'; return render();
    case 'resume': return resume();
    case 'setup':
      ui.setup = { game: d.game, variant: d.variant || null, target: prefs.target, doubling: prefs.doubling, humans: prefs.humans };
      ui.screen = 'setup'; return render();
    case 'opt': {
      const v = d.v === 'true' ? true : d.v === 'false' ? false : Number(d.v);
      ui.setup[d.k] = v; return render();
    }
    case 'start':
      prefs = { target: ui.setup.target, doubling: ui.setup.doubling, humans: ui.setup.humans };
      store.set(PREF_KEY, prefs);
      return startGame(ui.setup);
    case 'again': ui.modal = null; return startGame({ game: cfg.game, variant: cfg.variant, target: cfg.target, doubling: cfg.doubling, humans: humanCount() });
    case 'ready': ui.ready = true; return go();
    case 'bid': return act(() => T.placeBid(st, ui.viewSeat, Number(d.v)));
    case 'trump': return act(() => T.chooseTrump(st, ui.viewSeat, d.v));
    case 'contract': return act(() => X.chooseContract(st, ui.viewSeat, d.v));
    case 'dbl': ui.dbl = ui.dbl.includes(d.v) ? ui.dbl.filter((x) => x !== d.v) : [...ui.dbl, d.v]; return render();
    case 'dbl-ok': {
      const cards = X.doublable(st, ui.viewSeat).filter((c) => ui.dbl.includes(cid(c)));
      ui.dbl = [];
      return act(() => X.declareDoubles(st, ui.viewSeat, cards));
    }
    case 'next': return act(() => (cfg.game === 'tarneeb' ? T.nextRound(st) : X.nextContract(st)));
    case 'card': {
      if (ui.sel !== d.id) { ui.sel = d.id; ui.err = ''; return render(); }
      const c = st.hands[ui.viewSeat].find((x) => cid(x) === d.id);
      const seat = ui.viewSeat;
      if (cfg.game === 'tarneeb') return act(() => T.playCard(st, seat, c), seat);
      if (st.phase === 'trex') return act(() => X.trexPlay(st, seat, c), seat);
      return act(() => X.playCard(st, seat, c), seat);
    }
  }
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.modal) { ui.modal = null; render(); }
});

render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
