import { describe, it, expect } from 'vitest';
import { cropBox, parsePack, PHOTO_KEYS, OUT_W, OUT_H } from '../js/ui/photos.js';

describe('صور الكروت', () => {
  it('16 خانة: شب وبنت وشيخ وآص لكل شكل', () => {
    expect(PHOTO_KEYS).toHaveLength(16);
    expect(PHOTO_KEYS).toContain('S11');
    expect(PHOTO_KEYS).toContain('H14');
  });
  it('القصّ بيحافظ على نسبة الورقة: صورة عريضة بتنقص من الجنبين', () => {
    const b = cropBox(2000, 1000);
    expect(b.sh).toBe(1000);
    expect(b.sw / b.sh).toBeCloseTo(OUT_W / OUT_H, 5);
    expect(b.sx).toBeCloseTo((2000 - b.sw) / 2, 5);
  });
  it('صورة طويلة بتنقص من فوق وتحت مع ميل لفوق (الوجه)', () => {
    const b = cropBox(600, 2000);
    expect(b.sw).toBe(600);
    expect(b.sw / b.sh).toBeCloseTo(OUT_W / OUT_H, 5);
    expect(b.sy).toBeLessThan((2000 - b.sh) / 2);
  });
  it('الاستيراد بياخد بس الصور الصالحة وبيتجاهل الباقي', () => {
    const good = 'data:image/jpeg;base64,AAAA';
    const out = parsePack(JSON.stringify({ app: 'shadda-photos', v: 1, photos: {
      S11: good, H2: good, X13: good, D12: 'javascript:alert(1)', C13: 'data:image/svg+xml;base64,AAAA',
    } }));
    expect(out).toEqual({ S11: good });
  });
  it('ملف مش إلنا بينرفض', () => {
    expect(() => parsePack('{"app":"other","photos":{}}')).toThrow();
  });
});
