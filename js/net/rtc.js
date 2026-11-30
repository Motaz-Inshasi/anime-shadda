// اتصال مباشر بين الجوالات (WebRTC) على نفس الشبكة المحلية، بدون أي سيرفر وبدون نت.
// صاحب الغرفة بيعمل "عرض" (offer) والضيف بيرد (answer)، والرموز بتنتقل بالـ QR.
import { encodeSDP, decodeCode } from './sdp.js';

const CFG = { iceServers: [] }; // ولا سيرفر برّا: بس عناوين الشبكة المحلية

function gathered(pc, ms = 3000) {
  return new Promise((res) => {
    if (pc.iceGatheringState === 'complete') return res();
    const t = setTimeout(res, ms);
    pc.addEventListener('icegatheringstatechange', () => {
      if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); }
    });
  });
}

export async function hostOffer() {
  const pc = new RTCPeerConnection(CFG);
  const dc = pc.createDataChannel('shadda', { ordered: true });
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  return { pc, dc, code: encodeSDP(pc.localDescription.sdp, 'o') };
}

export async function hostAccept(pc, code) {
  const d = decodeCode(code);
  if (d.type !== 'answer') throw new Error('هاد كود صاحب غرفة، مش كود ضيف');
  await pc.setRemoteDescription(d);
}

export async function guestAnswer(code) {
  const d = decodeCode(code);
  if (d.type !== 'offer') throw new Error('هاد كود ضيف، مش كود صاحب الغرفة');
  const pc = new RTCPeerConnection(CFG);
  const dcP = new Promise((res) => pc.addEventListener('datachannel', (e) => res(e.channel)));
  await pc.setRemoteDescription(d);
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { pc, dcP, code: encodeSDP(pc.localDescription.sdp, 'a') };
}

// قناة الرسائل: JSON، وبتنادي onMsg وonClose
export function wire(dc, onMsg, onClose) {
  let closed = false;
  const close = () => { if (!closed) { closed = true; onClose(); } };
  dc.addEventListener('message', (e) => {
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m && typeof m === 'object') onMsg(m);
  });
  dc.addEventListener('close', close);
  dc.addEventListener('error', close);
  return {
    send(m) { if (dc.readyState === 'open') { try { dc.send(JSON.stringify(m)); } catch { /* */ } } },
    close() { try { dc.close(); } catch { /* */ } close(); },
  };
}

export const opened = (dc, ms = 20000) => new Promise((res, rej) => {
  if (dc.readyState === 'open') return res();
  const t = setTimeout(() => rej(new Error('timeout')), ms);
  dc.addEventListener('open', () => { clearTimeout(t); res(); }, { once: true });
});

// إذن الكاميرا بيخلّي المتصفح يحط عنوان الجهاز الحقيقي بالكود بدل اسم مخفي، والوصل بيزبط أكتر
export async function warmCamera() {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    s.getTracks().forEach((t) => t.stop());
    return true;
  } catch { return false; }
}

// ───── الدخول برقم الغرفة: نفس الاتصال، بس الرسائل بتنتقل عبر الموزّع بدل الـ QR ─────
// هون الضيف هو اللي بيعمل العرض، وصاحب الغرفة بيرد.
export async function guestOffer() {
  const pc = new RTCPeerConnection(CFG);
  const dc = pc.createDataChannel('shadda', { ordered: true });
  await pc.setLocalDescription(await pc.createOffer());
  await gathered(pc);
  return { pc, dc, sdp: pc.localDescription.sdp };
}
export const guestFinish = (pc, sdp) => pc.setRemoteDescription({ type: 'answer', sdp });

export async function hostAnswer(sdp) {
  const pc = new RTCPeerConnection(CFG);
  const dcP = new Promise((res) => pc.addEventListener('datachannel', (e) => res(e.channel)));
  await pc.setRemoteDescription({ type: 'offer', sdp });
  await pc.setLocalDescription(await pc.createAnswer());
  await gathered(pc);
  return { pc, dcP, sdp: pc.localDescription.sdp };
}
