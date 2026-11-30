// الدخول برقم الغرفة: موزّع عام مجاني (PeerJS) بيوصّل رسالتين بس وقت الدخول
// (عرض الاتصال والرد)، وبعدها اللعب كله مباشر بين الجوالات على نفس الشبكة.
// الموزّع ما بيشوف ولا ورقة ولا اسم: بس رقم الغرفة وبيانات الاتصال.
// إذا ما في نت، الـ QR بيضل شغال بدونه.
const HOST = 'wss://0.peerjs.com/peerjs?key=peerjs';
const PREFIX = 'shadda-room-v1-';

const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
export const roomId = (code) => PREFIX + code;
export const newRoomCode = () => String(1000 + rnd(9000));
export const validCode = (s) => /^\d{4}$/.test(String(s || '').trim());

// الموزّع بيقبل بس رسائل بشكل رسائل PeerJS الحقيقية
const wrap = (type, sdp, connectionId) => ({ sdp: { type, sdp }, type: 'data', connectionId, label: connectionId, serialization: 'json', reliable: true });

// بيفتح خط مع الموزّع باسم معيّن. بيرفض إذا الاسم مأخوذ أو ما في نت.
export function connect(id, onMsg, ms = 8000) {
  return new Promise((res, rej) => {
    let ws;
    try { ws = new WebSocket(`${HOST}&id=${encodeURIComponent(id)}&token=${rnd(1e9).toString(36)}&version=1.5.4`); } catch (e) { return rej(e); }
    let beat = null, opened = false;
    const t = setTimeout(() => { fail(new Error('offline')); }, ms);
    const stop = () => { clearInterval(beat); clearTimeout(t); try { ws.close(); } catch { /* */ } };
    const fail = (e) => { stop(); if (!opened) rej(e); };
    const api = {
      send(type, dst, sdpType, sdp, cid) { if (ws.readyState === 1) ws.send(JSON.stringify({ type, payload: wrap(sdpType, sdp, cid), dst })); },
      close: stop,
    };
    ws.onmessage = (m) => {
      let d; try { d = JSON.parse(m.data); } catch { return; }
      if (d.type === 'OPEN') { opened = true; clearTimeout(t); beat = setInterval(() => ws.readyState === 1 && ws.send('{"type":"HEARTBEAT"}'), 5000); return res(api); }
      if (d.type === 'ID-TAKEN') return fail(new Error('taken'));
      if (d.type === 'ERROR' || d.type === 'INVALID-KEY') return fail(new Error('offline'));
      if (opened) onMsg(d);
    };
    ws.onerror = () => fail(new Error('offline'));
    ws.onclose = () => { clearInterval(beat); if (!opened) rej(new Error('offline')); };
  });
}

// صاحب الغرفة: بيحجز رقم فاضي. onOffer(src, sdp, cid) لكل ضيف بيدق.
export async function openRoom(onOffer) {
  for (let i = 0; i < 5; i++) {
    const code = newRoomCode();
    try {
      const sig = await connect(roomId(code), (d) => {
        if (d.type === 'OFFER' && d.src && d.payload && d.payload.sdp && typeof d.payload.sdp.sdp === 'string') onOffer(d.src, d.payload.sdp.sdp, d.payload.connectionId);
      });
      return { code, sig };
    } catch (e) { if (e.message !== 'taken') throw e; }
  }
  throw new Error('offline');
}

// الضيف: بيبعت العرض لرقم الغرفة وبيستنّى الرد.
export async function knock(code, offerSdp, ms = 12000) {
  let got, gone;
  const answer = new Promise((r, j) => { got = r; gone = j; });
  const cid = 'dc_' + rnd(1e9).toString(36);
  const sig = await connect('shadda-g-' + rnd(1e9).toString(36) + rnd(1e9).toString(36), (d) => {
    if (d.type === 'ANSWER' && d.payload && d.payload.sdp && typeof d.payload.sdp.sdp === 'string') got(d.payload.sdp.sdp);
    if (d.type === 'EXPIRE') gone(new Error('no room'));
  });
  const t = setTimeout(() => gone(new Error('no room')), ms);
  try {
    sig.send('OFFER', roomId(code), 'offer', offerSdp, cid);
    return await answer;
  } finally { clearTimeout(t); sig.close(); }
}
