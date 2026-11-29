import { describe, it, expect } from 'vitest';
import { encodeSDP, decodeCode } from '../js/net/sdp.js';
import { perform, viewFor, HIDDEN } from '../js/games/actions.js';
import * as T from '../js/games/tarneeb.js';
import * as X from '../js/games/trex.js';
import { seeded, C, H } from './helpers.js';

// SDP حقيقي الشكل من كروم لقناة بيانات
const OFFER = [
  'v=0', 'o=- 4611731400430051336 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE 0', 'a=extmap-allow-mixed', 'a=msid-semantic: WMS',
  'm=application 51334 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 192.168.1.5',
  'a=candidate:3442447574 1 udp 2122260223 192.168.1.5 51334 typ host generation 0 network-id 1',
  'a=candidate:1028209470 1 udp 2122262783 2a01:db8::1 51335 typ host generation 0 network-id 2',
  'a=candidate:842163049 1 udp 2122194687 1f4712db-ea17-4bcf-a596-105139dfd8bf.local 60224 typ host generation 0',
  'a=candidate:2157334355 1 tcp 1518283007 192.168.1.5 9 typ host tcptype active generation 0',
  'a=ice-ufrag:kV3P', 'a=ice-pwd:HW8+qBDy6/mUOcb0Xx0Ff6lQ', 'a=ice-options:trickle',
  'a=fingerprint:sha-256 7B:8B:F0:65:5F:78:E2:51:3B:AC:6F:F3:3F:46:1B:35:DC:B8:5F:64:1A:24:C2:43:F0:A1:58:D0:A1:2C:19:08',
  'a=setup:actpass', 'a=mid:0', 'a=sctp-port:5000', 'a=max-message-size:262144', '',
].join('\r\n');

describe('رمز الاتصال المختصر', () => {
  it('قصير بما يكفي لـ QR صغير', () => {
    const code = encodeSDP(OFFER, 'o');
    expect(code.startsWith('SH1.o.')).toBe(true);
    expect(code.length).toBeLessThan(200);
  });

  it('بيرجع SDP فيه نفس بيانات الاتصال', () => {
    const d = decodeCode(encodeSDP(OFFER, 'o'));
    expect(d.type).toBe('offer');
    expect(d.sdp).toContain('a=ice-ufrag:kV3P');
    expect(d.sdp).toContain('a=ice-pwd:HW8+qBDy6/mUOcb0Xx0Ff6lQ');
    expect(d.sdp).toContain('a=fingerprint:sha-256 7B:8B:F0:65:5F:78:E2:51:3B:AC:6F:F3:3F:46:1B:35:DC:B8:5F:64:1A:24:C2:43:F0:A1:58:D0:A1:2C:19:08');
    expect(d.sdp).toContain('192.168.1.5 51334 typ host');
    expect(d.sdp).toContain('1f4712db-ea17-4bcf-a596-105139dfd8bf.local 60224 typ host');
    expect(d.sdp).not.toContain('tcp');
    expect(d.sdp).toContain('a=setup:actpass');
  });

  it('الرد بياخد setup:active', () => {
    const ans = OFFER.replace('a=setup:actpass', 'a=setup:active');
    expect(decodeCode(encodeSDP(ans, 'a')).sdp).toContain('a=setup:active');
  });

  it('رمز غلط بينرفض', () => {
    expect(() => decodeCode('hello')).toThrow();
    expect(() => decodeCode('SH1.o.a.b.short.1.2.3.4:5')).toThrow();
  });
});

describe('صاحب الغرفة الحكم', () => {
  it('كل لاعب بيوصله ورقه بس', () => {
    const st = T.newTarneeb({ target: 31 }, seeded(5));
    const v = viewFor(st, 2);
    expect(v.hands[2]).toEqual(st.hands[2]);
    for (const p of [0, 1, 3]) {
      expect(v.hands[p]).toHaveLength(13);
      expect(v.hands[p].every((c) => c === HIDDEN)).toBe(true);
    }
    expect(JSON.stringify(v)).not.toContain(JSON.stringify(st.hands[0]));
  });

  it('التركس: الضيف بيوصله اللي انأكل (مكشوف للكل) بس مش ورق غيره', () => {
    let st = X.newTrex({ variant: 'complex', doubling: false, owner: 0 }, seeded(4));
    st = X.chooseContract(st, 0, 'complex');
    for (let i = 0; i < 4; i++) st = X.playCard(st, st.turn, X.legalPlays(st, st.turn)[0]);
    const v = viewFor(st, 2);
    expect(v.taken).toEqual(st.taken);
    expect(X.eaten(v, st.lastTrick.winner).tricks).toBe(1);
    for (const p of [0, 1, 3]) expect(v.hands[p].every((c) => c === HIDDEN)).toBe(true);
  });

  it('الحركة بتنفّذ بس إذا دور اللاعب وقانونية', () => {
    let st = T.newTarneeb({ target: 31, dealer: 3 }, seeded(5));
    expect(() => perform(st, 1, { k: 'bid', v: 7 })).toThrow(); // مش دوره
    st = perform(st, 0, { k: 'bid', v: 13 });
    st = perform(st, 0, { k: 'trump', v: 'S' });
    st = { ...st, hands: [H('2S 9C'), H('3S 9D'), H('2H 8D'), H('6S 7D')] };
    expect(() => perform(st, 0, { k: 'play', card: C('9C') })).not.toThrow();
    st = perform(st, 0, { k: 'play', card: C('2S') });
    expect(() => perform(st, 1, { k: 'play', card: C('9D') })).toThrow(); // لازم يلحق الشكل
  });

  it('بيرفض ورقة مزوّرة أو حركة غريبة', () => {
    const st = T.newTarneeb({ target: 31, dealer: 3 }, seeded(5));
    expect(() => perform(st, 0, { k: 'play', card: { s: 'Z', r: 99 } })).toThrow();
    expect(() => perform(st, 0, { k: 'hack' })).toThrow();
    expect(() => perform(st, 0, null)).toThrow();
    expect(() => perform(st, 0, { k: 'contract', v: 'trex' })).toThrow(); // مش تركس
  });

  it('تركس: عقد ودبل وتنزيل عبر نفس الطريق', () => {
    let st = X.newTrex({ variant: 'kingdoms', doubling: true, owner: 0 }, seeded(2));
    st = { ...st, hands: [H('AS 2H'), H('QS 3H'), H('2S 4H'), H('3S 5H')] };
    st = perform(st, 0, { k: 'contract', v: 'banat' });
    st = perform(st, 1, { k: 'double', cards: [C('QS')] });
    expect(st.phase).toBe('play');
    expect(st.doubled).toHaveLength(1);
  });
});
