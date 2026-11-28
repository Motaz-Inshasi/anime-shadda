// الواجهة: بتعرض الحالة وبتنادي منطق اللعبة. ما في أي طلب للنت ولا تتبع.
// الأداء: شاشة اللعب بتنبني مرة وحدة، وبعدين بس الأجزاء اللي تغيّرت بتتحدّث (الإيد واللمّة بمفاتيح).
// الحركة: transform/opacity بس (Web Animations)، وبتنطفي مع prefers-reduced-motion.
import { cardURL, setPhotos, preloadAll } from '../cards/art.js';
import { SUIT_NAME, SUIT_SYMBOL, SUITS, sortHand, cid } from '../core/cards.js';
import * as T from '../games/tarneeb.js';
import * as X from '../games/trex.js';
import * as TA from '../ai/tarneebAI.js';
import * as XA from '../ai/trexAI.js';
import { RULES_HTML } from './rules.js';
import { PHOTO_KEYS, loadPhotos, savePhoto, deletePhoto, fileToCardImage, exportPack, parsePack } from './photos.js';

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

let prefs = { target: 31, doubling: true, humans: 1, ...(store.get(PREF_KEY) || {}) };
let photos = {};
let cfg = null;
let st = null;
let ui = { screen: 'home', setup: null, sel: null, showLast: false, viewSeat: 0, ready: true, dbl: [], modal: null, err: '', dealing: false, busy: false };
let timer = null;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const num = (n) => (n > 0 ? '+' + n : String(n));
const RANK_AR = { 11: 'شب', 12: 'بنت', 13: 'شيخ', 14: 'آص' };
const cardName = (c) => `${RANK_AR[c.r] || c.r} ${SUIT_NAME[c.s]}`;
const img = (c, cls = '') => `<img src="${cardURL(c)}" alt="${c ? esc(cardName(c)) : 'ورقة مقلوبة'}" class="${cls}" draggable="false" decoding="async">`;
const red = (s) => s === 'H' || s === 'D';
const G = () => (cfg.game === 'tarneeb' ? T : X);
const rel = (seat) => (seat - ui.viewSeat + 4) % 4;
const humanCount = () => cfg.humans.filter(Boolean).length;
const SEAT_COLORS = ['#e3b65f', '#5fb8e3', '#e3825f', '#a58be3'];
const setHTML = (el, html) => { if (el && el._h !== html) { el.innerHTML = html; el._h = html; } };

// ───── الأسماء والمقاعد ─────
function seatNames(game, humans) {
  const n = humans.filter(Boolean).length;
  if (n === 1) return game === 'tarneeb' ? ['أنت', 'اليمين', 'شريكك', 'اليسار'] : ['أنت', 'اليمين', 'المقابل', 'اليسار'];
  let h = 0;
  return humans.map((isH) => (isH ? `لاعب ${['١', '٢', '٣', '٤'][h++]}` : 'كمبيوتر'));
}
const humanSeats = (n) => [[true, false, false, false], [true, false, true, false], [true, true, true, false], [true, true, true, true]][n - 1];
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
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: 0, ready: setup.humans === 1, dbl: [], modal: null, err: '', dealing: true };
  save();
  render();
  go();
}

function resume() {
  const s = store.get(SAVE_KEY);
  if (!s || !s.cfg || !s.st) return;
  cfg = s.cfg; st = s.st;
  ui = { ...ui, screen: 'game', sel: null, showLast: false, viewSeat: s.viewSeat || 0, ready: humanCount() === 1, dbl: [], modal: null, err: '', dealing: true };
  render();
  go();
}

// ───── تنفيذ حركة ─────
const handKey = (s) => (s && s.hands ? s.hands.map((h) => h.map(cid).join('')).join('|') : '');

function apply(ns, ev = null) {
  const prev = st;
  lastTick = Date.now();
  const completed = ns.lastTrick && ns.lastTrick !== prev.lastTrick;
  const dealt = ns.hands && ns.hands[0].length === 13 && handKey(ns) !== handKey(prev);
  st = ns;
  ui.sel = null; ui.err = ''; ui.dealing = dealt;
  if (dealt) { ui.modal = null; ui.hideResult = false; }
  save();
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

// الحلقة: إذا الدور لكمبيوتر بيلعب بعد شوي.
function go() {
  clearTimeout(timer);
  botPending = false;
  if (ui.screen !== 'game') return;
  update();
  if (ui.showLast || !st) return;
  const a = G().actor(st);
  if (!a) return;
  if (cfg.humans[a.seat]) {
    if (humanCount() > 1 && a.seat !== ui.viewSeat) {
      ui.viewSeat = a.seat; ui.ready = false; ui.sel = null; save(); update();
    }
    if (cfg.game === 'trex' && a.kind === 'trex' && ui.ready && !X.trexMoves(st, a.seat).length) {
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
  if (ui.screen !== 'game' || !st || ui.modal) return;
  const idle = Date.now() - lastTick;
  if (ui.showLast && idle > TRICK_PAUSE + 2500) { ui.showLast = false; go(); return; }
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
    return update();
  }
  if (ui.screen === 'home') $app.innerHTML = homeHTML();
  else if (ui.screen === 'setup') $app.innerHTML = setupHTML();
  else if (ui.screen === 'photos') $app.innerHTML = photosHTML();
  $app.insertAdjacentHTML('beforeend', `<div id="g-modal">${ui.modal ? ui.modal() : ''}</div>`);
}

function homeHTML() {
  const saved = store.get(SAVE_KEY);
  const what = saved && saved.cfg ? (saved.cfg.game === 'tarneeb' ? 'طرنيب' : saved.cfg.variant === 'complex' ? 'تركس كومبلكس' : 'تركس ممالك') : '';
  const fan = [{ s: 'S', r: 14 }, { s: 'H', r: 13 }, { s: 'D', r: 12 }, { s: 'C', r: 11 }];
  return `<div class="home">
    <div class="logo"><div class="fan">${fan.map((c, i) => `<span style="--i:${i}">${img(c)}</span>`).join('')}</div>
      <h1>شدّة أنمي</h1><p>طرنيب وتركس — بتشتغل بدون نت</p></div>
    ${saved && saved.cfg ? `<button class="big-btn primary" data-act="resume"><b>كمّل اللعبة</b><small>${what} — من وين ما وقفت</small></button>` : ''}
    <button class="big-btn" data-act="setup" data-game="tarneeb"><span class="ico">♠</span><b>طرنيب</b><small>فريقين متقابلين، مزايدة وطرنيب</small></button>
    <button class="big-btn" data-act="setup" data-game="trex" data-variant="kingdoms"><span class="ico red">♥</span><b>تركس ممالك</b><small>فرادى، 4 ممالك × 5 عقود</small></button>
    <button class="big-btn" data-act="setup" data-game="trex" data-variant="complex"><span class="ico red">♦</span><b>تركس كومبلكس</b><small>فرادى، 4 ممالك × عقدين</small></button>
    <div class="home-links"><button class="link-btn" data-act="photos">🖼️ صور الكروت</button><button class="link-btn" data-act="rules">📖 القواعد</button></div>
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
    <div class="field"><span class="lbl">مين بيلعب؟</span>${seg('humans', s.humans, [[1, 'أنا والكمبيوتر'], [2, '2 لاعبين'], [3, '3 لاعبين'], [4, '4 لاعبين']])}
      <div class="hint">${pass ? `جهاز واحد بيتمرّر: ${s.humans} لاعبين على نفس الجوال${s.game === 'tarneeb' && s.humans === 2 ? ' (شركاء)' : ''}، والباقي كمبيوتر. قبل كل دور بتطلع شاشة "مرّر الجهاز" عشان ما حدا يشوف ورق غيره.` : 'إنت تحت، و3 خصوم كمبيوتر.'}</div></div>
    <button class="big-btn primary" data-act="start"><b>يلا نلعب</b></button>
    <button class="link-btn" data-act="home">رجوع</button>
  </div>`;
}

function photosHTML() {
  const has = Object.keys(photos).length;
  const tiles = PHOTO_KEYS.map((k) => {
    const c = { s: k[0], r: Number(k.slice(1)) };
    return `<div class="ph-tile">${img(c)}<div class="ph-name">${esc(cardName(c))}</div>
      <div class="ph-btns"><label class="mini-btn">صورة<input type="file" accept="image/*" data-photo="${k}" class="vh"></label>${photos[k] ? `<button class="mini-btn ghost" data-act="ph-del" data-k="${k}" aria-label="رجّع الرسمة">↺</button>` : ''}</div></div>`;
  }).join('');
  return `<div class="home photos">
    <h2>صور الكروت</h2>
    <p class="hint">اختار صورة من جوالك لأي شب أو بنت أو شيخ أو آص، واللعبة بتقصّها على مقاس الورقة. الصور بتضل على هالجهاز بس وما بتطلع لأي مكان.</p>
    <div class="ph-grid">${tiles}</div>
    <div class="field"><span class="lbl">شارك الصور مع أصحابك</span>
      <div class="btns">${has ? '<button data-act="ph-export">تصدير ملف الصور</button>' : ''}<label class="btn-like">استيراد ملف<input type="file" accept=".json,application/json" data-import="1" class="vh"></label></div>
      <div class="hint">التصدير بيعمل ملف واحد بتبعته على الواتساب أو البلوتوث، وصاحبك بيستورده من هون.</div></div>
    <button class="link-btn" data-act="home">رجوع</button>
  </div>`;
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
      <div class="panel" id="g-panel" aria-live="polite"></div>
    </main>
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
  if (trexBoard) updateBoard(ev, handBefore); else updateCenter(ev, handBefore);
  setHTML($('g-panel'), panelHTML());
  updateHand();
  setHTML($('g-modal'), modalHTML());
  if (ui.dealing) { ui.dealing = false; dealFx(); }
}

const rectsOf = (el) => {
  const m = new Map();
  if (el) for (const b of el.children) if (b.dataset.id) m.set(b.dataset.id, b.getBoundingClientRect());
  return m;
};

function barHTML() {
  const n = cfg.names;
  if (cfg.game === 'tarneeb') {
    const [tA, tB] = teamNames();
    let info = `<b>طرنيب</b><span class="sub">لـ${st.target}</span>`;
    let pill = '';
    if (st.high && st.phase !== 'bidding') {
      pill = `<span class="pill">${st.high.bid} · ${esc(n[st.high.seat])}${st.trump ? ` · <span class="${red(st.trump) ? 'red' : ''}">${SUIT_SYMBOL[st.trump]}</span>` : ''}</span>`;
    } else info += `<span class="sub">جولة ${st.roundNo}</span>`;
    return `<button class="icon-btn" data-act="menu" aria-label="القائمة">☰</button><div class="info">${info}${pill}</div>
      <div class="scores"><span class="chip us"><small>${esc(tA)}</small><b>${st.scores[0]}</b></span><span class="chip them"><small>${esc(tB)}</small><b>${st.scores[1]}</b></span></div>`;
  }
  const k = st.contract ? X.CONTRACT_NAME[st.contract] : 'اختيار العقد';
  return `<button class="icon-btn" data-act="menu" aria-label="القائمة">☰</button><div class="info"><b>${cfg.variant === 'complex' ? 'كومبلكس' : 'تركس'}</b><span class="sub">مملكة ${esc(n[st.owner])} · ${st.kingdomsDone + 1}/4</span><span class="pill">${k}</span></div>`;
}

function updateSeat(seat) {
  const r = rel(seat);
  const el = $(`g-s${r}`);
  const a = G().actor(st);
  el.classList.toggle('turn', !!(a && a.seat === seat && !ui.showLast));
  el.classList.toggle('win', !!(ui.showLast && st.lastTrick && st.lastTrick.winner === seat));
  el.style.setProperty('--c', SEAT_COLORS[seat]);
  const name = cfg.names[seat];
  const pn = /لاعب (.)/.exec(name);
  setHTML(el.querySelector('.av'), esc(pn ? pn[1] : cfg.humans[seat] ? '🙂' : ['🙂', '🦊', '🐼', '🐯'][seat]));
  setHTML(el.querySelector('.nm'), esc(name));
  const tags = [];
  let bub = '';
  if (cfg.game === 'tarneeb') {
    if (humanCount() > 1) tags.push(teamNames()[seat % 2]);
    if (st.dealer === seat) tags.push('موزّع');
    if (st.phase === 'bidding') {
      const b = [...st.bids].reverse().find((x) => x.seat === seat);
      if (b) bub = b.bid ? `${b.bid}` : 'باس';
    } else if (st.high && st.high.seat === seat) tags.push(`<span class="tag hot">طالب ${st.high.bid}</span>`);
    if (st.phase !== 'bidding' && st.phase !== 'trump') tags.push(`لمّات ${st.tricks[seat]}`);
  } else {
    tags.push(`<span class="tag score">${st.scores[seat]}</span>`);
    if (st.owner === seat) tags.push('<span class="tag hot">👑</span>');
    if (st.phase === 'play') tags.push(`لمّات ${st.tricks[seat]}`);
    if (st.doubled && st.doubled.some((d) => d.by === seat)) bub = 'دبل!';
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
      el.innerHTML = img(p.card);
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
  const hidden = humanCount() > 1 && !ui.ready;
  const a = G().actor(st);
  const myTurn = !hidden && a && a.seat === seat && (a.kind === 'play' || a.kind === 'trex') && !ui.showLast;
  const legal = new Set(myTurn ? myLegal(seat).map(cid) : []);
  const list = hidden
    ? st.hands[seat].map((_, i) => ({ id: 'b' + i, c: null }))
    : sortHand(st.hands[seat], cfg.game === 'tarneeb' ? st.trump : null).map((c) => ({ id: cid(c), c }));

  const W = box.clientWidth || 360;
  const cw = Math.round(Math.max(58, Math.min(104, W * 0.19)));
  box.style.setProperty('--cw', `${cw}px`);
  const n = list.length;
  const mid = (n - 1) / 2;
  const tilt = W < 600 ? 1.2 : 0.9;
  // الدوران بيبعّد الطرفين لبرّا، فبنحسب حسابه عشان المروحة ما تطلع برّا الشاشة
  const swing = Math.sin((mid * tilt * Math.PI) / 180) * cw * 1.4 * 1.4;
  const step = n > 1 ? Math.min(cw * 0.66, (W - cw - 12 - 2 * swing) / (n - 1)) : 0;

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
    const off = i - mid;
    const ok = legal.has(x.id);
    const sel = ui.sel === x.id;
    el.className = `hc${myTurn && !ok ? ' off' : ''}${sel ? ' sel' : ''}${myTurn && ok ? ' ok' : ''}`;
    el.disabled = !ok;
    el.style.zIndex = String(i + 1);
    el.style.transform = `translateX(${(off * step).toFixed(1)}px) translateY(${(off * off * (W < 600 ? 0.4 : 0.3) + (sel ? -26 : 0)).toFixed(1)}px) rotate(${(off * tilt).toFixed(2)}deg)`;
    if (fresh && dealFrom) {
      const inner = el.firstChild;
      requestAnimationFrame(() => {
        const b = center(inner.getBoundingClientRect()), f = center(dealFrom);
        inner.animate(
          [{ transform: `translate(${f.x - b.x}px, ${f.y - b.y}px) rotate(${-off * 8}deg) scale(.6)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
          { duration: 420, delay: i * 35, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' },
        );
      });
    }
  });
}

function panelHTML() {
  if (ui.err) return `<div class="msg err">${esc(ui.err)}</div>`;
  if (humanCount() > 1 && !ui.ready) return '';
  const a = G().actor(st);
  const n = cfg.names;
  if (st.phase === 'roundEnd' || st.phase === 'gameOver') return ui.showLast ? '' : `<div class="btns"><button class="primary" data-act="show-result">النتيجة</button></div>`;
  if (!a) return '';
  if (!cfg.humans[a.seat]) {
    const what = { bid: 'بيفكّر بالطلب', trump: 'بيختار الطرنيب', play: 'بيلعب', contract: 'بيختار العقد', double: 'بيقرر الدبل', trex: 'بينزّل' }[a.kind];
    return `<div class="msg dim">${esc(n[a.seat])} ${what}<span class="dots"><i></i><i></i><i></i></span></div>`;
  }
  if (a.seat !== ui.viewSeat) return '';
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
    return `<div class="msg">مملكتك — شوف ورقك واختار العقد</div><div class="btns">${st.left.map((k) => `<button class="contract" data-act="contract" data-v="${k}"><b>${X.CONTRACT_NAME[k]}</b><small>${desc[k]}</small></button>`).join('')}</div>`;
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
  if (humanCount() > 1 && !ui.ready) {
    const n = cfg.names[ui.viewSeat];
    return `<div class="modal cover"><div class="sheet center-sheet"><div class="big-ico">🔄</div><h2>دور ${esc(n)}</h2><p>مرّر الجهاز لـ${esc(n)} وما حدا يطّلع 😄</p><div class="btns"><button class="primary" data-act="ready">أنا ${esc(n)}، ورجيني ورقي</button></div></div></div>`;
  }
  if ((st.phase === 'roundEnd' || st.phase === 'gameOver') && !ui.showLast && !ui.hideResult) return resultHTML();
  return '';
}

function resultHTML() {
  const n = cfg.names;
  const over = st.phase === 'gameOver';
  const nextBtn = over ? '<button class="primary" data-act="again">لعبة جديدة</button><button data-act="home">الرئيسية</button>' : `<button class="primary" data-act="next">${cfg.game === 'tarneeb' ? 'الجولة الجاية' : 'العقد الجاي'}</button>`;
  const btns = nextBtn + '<button data-act="log">الحساب</button><button class="ghost" data-act="hide-result">شوف الطاولة</button>';
  if (cfg.game === 'tarneeb') {
    const r = st.lastRound;
    const [tA, tB] = teamNames();
    const title = over ? `🏆 ${st.winner === 0 ? esc(tA) : esc(tB)} ربحوا!` : (r.made ? '✓ جابوها' : '✗ ما جابوها');
    const body = `<p class="lead">${esc(n[r.bidder])} طلب <b>${r.bid}</b> ${SUIT_SYMBOL[r.trump]} وجاب فريقه <b>${r.tricks[r.bidder % 2]}</b> لمّات</p>
      <div class="score-row"><div class="sc us"><small>${esc(tA)}</small><b>${st.scores[0]}</b><span>${num(r.points[0])}</span></div><div class="sc them"><small>${esc(tB)}</small><b>${st.scores[1]}</b><span>${num(r.points[1])}</span></div></div>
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
  const n = cfg.names;
  if (cfg.game === 'tarneeb') {
    const rows = st.history.map((h) => `<tr><td>${h.round}</td><td>${esc(n[h.bidder])} ${h.bid} ${SUIT_SYMBOL[h.trump]}</td><td class="n">${h.tricks[0]}–${h.tricks[1]}</td><td class="n">${num(h.points[0])}</td><td class="n">${num(h.points[1])}</td></tr>`).join('');
    return sheet('الحساب', `<table><tr><th>#</th><th>الطلب</th><th>لمّات</th><th>${teamNames()[0]}</th><th>${teamNames()[1]}</th></tr>${rows}<tr><th colspan="3">المجموع</th><th class="n">${st.scores[0]}</th><th class="n">${st.scores[1]}</th></tr></table>`);
  }
  const rows = st.history.map((h) => `<tr><td>${X.CONTRACT_NAME[h.contract]}<br><small>${esc(n[h.owner])}</small></td>${h.points.map((p) => `<td class="n">${num(p)}</td>`).join('')}</tr>`).join('');
  return sheet('الحساب', `<table><tr><th>العقد</th>${n.map((x) => `<th>${esc(x)}</th>`).join('')}</tr>${rows}<tr><th>المجموع</th>${st.scores.map((s) => `<th class="n">${s}</th>`).join('')}</tr></table>`);
}

const menuModal = () => sheet('القائمة', '<p>اللعبة محفوظة على الجهاز، وبتقدر تكمّلها بعدين من الرئيسية.</p>',
  '<button data-act="log">الحساب</button><button data-act="rules">القواعد</button><button data-act="home">الرئيسية</button><button class="primary" data-act="close">رجوع للعب</button>');

function closeModal() { ui.modal = null; ui.screen === 'game' ? update() : render(); }

// ───── الأحداث ─────
$app.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const d = t.dataset;
  switch (d.act) {
    case 'close-bg': if (e.target === t && ui.modal) closeModal(); return;
    case 'close': return closeModal();
    case 'rules': ui.modal = () => sheet('القواعد', RULES_HTML); return ui.screen === 'game' ? update() : render();
    case 'menu': ui.modal = menuModal; return update();
    case 'log': ui.modal = logModal; return update();
    case 'show-result': ui.hideResult = false; return update();
    case 'hide-result': ui.hideResult = true; return update();
    case 'home': clearTimeout(timer); ui.modal = null; ui.screen = 'home'; return render();
    case 'photos': ui.modal = null; ui.screen = 'photos'; return render();
    case 'ph-del': return deletePhoto(d.k).catch(() => {}).then(() => { delete photos[d.k]; setPhotos(photos); render(); });
    case 'ph-export': return exportPack(photos);
    case 'resume': return resume();
    case 'setup':
      ui.setup = { game: d.game, variant: d.variant || null, target: prefs.target, doubling: prefs.doubling, humans: prefs.humans };
      ui.screen = 'setup'; return render();
    case 'opt': {
      ui.setup[d.k] = d.v === 'true' ? true : d.v === 'false' ? false : Number(d.v);
      return render();
    }
    case 'start':
      prefs = { target: ui.setup.target, doubling: ui.setup.doubling, humans: ui.setup.humans };
      store.set(PREF_KEY, prefs);
      return startGame(ui.setup);
    case 'again': ui.modal = null; ui.hideResult = false; return startGame({ game: cfg.game, variant: cfg.variant, target: cfg.target, doubling: cfg.doubling, humans: humanCount() });
    case 'ready': ui.ready = true; ui.dealing = true; return go();
    case 'bid': return act(() => T.placeBid(st, ui.viewSeat, Number(d.v)));
    case 'trump': return act(() => T.chooseTrump(st, ui.viewSeat, d.v));
    case 'contract': return act(() => X.chooseContract(st, ui.viewSeat, d.v));
    case 'dbl': ui.dbl = ui.dbl.includes(d.v) ? ui.dbl.filter((x) => x !== d.v) : [...ui.dbl, d.v]; return update();
    case 'dbl-ok': {
      const cards = X.doublable(st, ui.viewSeat).filter((c) => ui.dbl.includes(cid(c)));
      ui.dbl = [];
      return act(() => X.declareDoubles(st, ui.viewSeat, cards));
    }
    case 'next': ui.hideResult = false; return act(() => (cfg.game === 'tarneeb' ? T.nextRound(st) : X.nextContract(st)));
    case 'card': {
      if (t.disabled) return;
      if (ui.sel !== d.id) { ui.sel = d.id; ui.err = ''; return update(); }
      const c = st.hands[ui.viewSeat].find((x) => cid(x) === d.id);
      const seat = ui.viewSeat;
      const ev = { seat, card: c };
      if (cfg.game === 'tarneeb') return act(() => T.playCard(st, seat, c), ev);
      if (st.phase === 'trex') return act(() => X.trexPlay(st, seat, c), ev);
      return act(() => X.playCard(st, seat, c), ev);
    }
  }
});

// اختيار صورة أو استيراد ملف
$app.addEventListener('change', async (e) => {
  const inp = e.target;
  if (!(inp instanceof HTMLInputElement) || !inp.files || !inp.files[0]) return;
  const file = inp.files[0];
  try {
    if (inp.dataset.photo) {
      const data = await fileToCardImage(file);
      await savePhoto(inp.dataset.photo, data);
      photos = { ...photos, [inp.dataset.photo]: data };
    } else if (inp.dataset.import) {
      const got = parsePack(await file.text());
      for (const [k, v] of Object.entries(got)) await savePhoto(k, v);
      photos = { ...photos, ...got };
    }
    setPhotos(photos);
  } catch (err) {
    console.warn(err);
    alert('ما زبطت الصورة/الملف. جرّب صورة تانية.');
  }
  render();
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && ui.modal) closeModal();
});

let resizeT = null;
window.addEventListener('resize', () => {
  clearTimeout(resizeT);
  resizeT = setTimeout(() => { if (ui.screen === 'game') updateHand(); }, 120);
});

// ───── البداية ─────
if (FAST) window.__shadda = { ui: () => ui, st: () => st, go: () => go() }; // للفحص الآلي بس
render();
loadPhotos().then((p) => {
  photos = p;
  if (Object.keys(p).length) { setPhotos(p); render(); }
}).finally(() => {
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300));
  idle(() => preloadAll());
});

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
