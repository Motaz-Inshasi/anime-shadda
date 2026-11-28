// رمز اتصال قصير بدل SDP الكامل، عشان يطلع QR صغير ينمسح بسهولة.
// بناخد بس اللي بيلزم لقناة بيانات: ufrag وpwd وبصمة DTLS وعناوين الأجهزة على الشبكة المحلية.
// الشكل: SH1.<o|a>.<ufrag>.<pwd>.<بصمة base64url>.<مرشّح>~<مرشّح>...

const PREFIX = 'SH1';

const b64u = {
  enc(bytes) {
    let s = '';
    for (const b of bytes) s += String.fromCharCode(b);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  },
  dec(str) {
    const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
    return Uint8Array.from(s, (c) => c.charCodeAt(0));
  },
};

const MDNS = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})\.local$/i;
const IPV4 = /^\d{1,3}(\.\d{1,3}){3}$/;

function packAddr(addr) {
  const m = MDNS.exec(addr);
  if (m) {
    const hex = m.slice(1).join('');
    return 'm' + b64u.enc(Uint8Array.from(hex.match(/../g), (h) => parseInt(h, 16)));
  }
  if (IPV4.test(addr)) return addr;
  return null; // IPv6 أو أشكال تانية: ما بنحتاجها على شبكة محلية
}

function unpackAddr(s) {
  if (s[0] === 'm') {
    const hex = [...b64u.dec(s.slice(1))].map((b) => b.toString(16).padStart(2, '0')).join('');
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}.local`;
  }
  if (IPV4.test(s)) return s;
  throw new Error('bad address');
}

// sdp: نص SDP، kind: 'o' للعرض (offer) أو 'a' للرد (answer)
export function encodeSDP(sdp, kind) {
  const line = (re) => { const m = re.exec(sdp); return m ? m[1].trim() : null; };
  const ufrag = line(/a=ice-ufrag:(.+)/);
  const pwd = line(/a=ice-pwd:(.+)/);
  const fp = line(/a=fingerprint:sha-256 (.+)/i);
  if (!ufrag || !pwd || !fp) throw new Error('incomplete sdp');
  if (/[.~]/.test(ufrag + pwd)) throw new Error('unexpected chars');
  const fpBytes = Uint8Array.from(fp.split(':'), (h) => parseInt(h, 16));
  const cands = [];
  const seen = new Set();
  for (const m of sdp.matchAll(/a=candidate:\S+ 1 udp \d+ (\S+) (\d+) typ (host|srflx)/gi)) {
    const a = packAddr(m[1]);
    if (!a) continue;
    const c = `${a}:${m[2]}`;
    if (!seen.has(c)) { seen.add(c); cands.push(c); }
  }
  if (!cands.length) throw new Error('no candidates');
  return [PREFIX, kind, ufrag, pwd, b64u.enc(fpBytes), cands.slice(0, 4).join('~')].join('.');
}

export function decodeCode(code) {
  // عناوين IPv4 فيها نقاط، فآخر جزء بناخده كامل
  const all = String(code).trim().split('.');
  const parts = [...all.slice(0, 5), all.slice(5).join('.')];
  if (all.length < 6 || parts[0] !== PREFIX || !/^[oa]$/.test(parts[1]) || !parts[5]) throw new Error('bad code');
  const [, kind, ufrag, pwd, fp64, candStr] = parts;
  const fp = [...b64u.dec(fp64)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(':');
  if (fp.length !== 95) throw new Error('bad fingerprint');
  const cands = candStr.split('~').map((c, i) => {
    const k = c.lastIndexOf(':');
    const addr = unpackAddr(c.slice(0, k));
    const port = Number(c.slice(k + 1));
    if (!(port > 0 && port < 65536)) throw new Error('bad port');
    return `a=candidate:${i + 1} 1 udp ${2122260223 - i} ${addr} ${port} typ host generation 0`;
  });
  const sdp = [
    'v=0',
    `o=- ${Date.now()} 2 IN IP4 127.0.0.1`,
    's=-',
    't=0 0',
    'a=group:BUNDLE 0',
    'a=msid-semantic: WMS',
    'm=application 9 UDP/DTLS/SCTP webrtc-datachannel',
    'c=IN IP4 0.0.0.0',
    ...cands,
    `a=ice-ufrag:${ufrag}`,
    `a=ice-pwd:${pwd}`,
    `a=fingerprint:sha-256 ${fp}`,
    `a=setup:${kind === 'o' ? 'actpass' : 'active'}`,
    'a=mid:0',
    'a=sctp-port:5000',
    'a=max-message-size:262144',
    '',
  ].join('\r\n');
  return { type: kind === 'o' ? 'offer' : 'answer', sdp };
}
