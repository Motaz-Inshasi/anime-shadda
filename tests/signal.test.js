import { describe, it, expect } from 'vitest';
import { newRoomCode, validCode, roomId } from '../js/net/signal.js';

describe('رقم الغرفة', () => {
  it('دايمًا 4 أرقام', () => {
    for (let i = 0; i < 500; i++) expect(validCode(newRoomCode())).toBe(true);
  });
  it('بيرفض الغلط', () => {
    for (const s of ['', '123', '12345', 'abcd', '12a4', null]) expect(validCode(s)).toBe(false);
  });
  it('اسم الغرفة عند الموزّع فيه بادئة اللعبة', () => {
    expect(roomId('4827')).toBe('shadda-room-v1-4827');
  });
});
