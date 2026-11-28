// صور الكروت من الجوال: بتنقصّ على مقاس الورقة وبتنحفظ بـ IndexedDB على نفس الجهاز بس.
// ما في أي رفع ولا إرسال. التصدير بيعمل ملف JSON بتبعته لأصحابك بإيدك.

const DB = 'shadda';
const STORE = 'photos';
export const PHOTO_KEYS = [];
for (const s of ['H', 'D', 'C', 'S']) for (const r of [11, 12, 13, 14]) PHOTO_KEYS.push(s + r);
const KEY_RE = /^[HDCS](11|12|13|14)$/;
const DATA_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_DATA = 3_000_000;

// مقاس منطقة الصورة بالورقة (226×326) × 2 للوضوح
export const OUT_W = 452;
export const OUT_H = 652;

function open() {
  return new Promise((res, rej) => {
    if (!('indexedDB' in globalThis)) return rej(new Error('no idb'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

async function tx(mode, fn) {
  const db = await open();
  return new Promise((res, rej) => {
    const t = db.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => { db.close(); res(out && 'result' in out ? out.result : undefined); };
    t.onerror = () => { db.close(); rej(t.error); };
  });
}

export async function loadPhotos() {
  try {
    const db = await open();
    return await new Promise((res) => {
      const out = {};
      const req = db.transaction(STORE).objectStore(STORE).openCursor();
      req.onsuccess = () => {
        const c = req.result;
        if (!c) { db.close(); return res(out); }
        if (KEY_RE.test(c.key) && typeof c.value === 'string' && DATA_RE.test(c.value)) out[c.key] = c.value;
        c.continue();
      };
      req.onerror = () => { db.close(); res(out); };
    });
  } catch { return {}; }
}

export const savePhoto = (key, dataURL) => {
  if (!KEY_RE.test(key) || !DATA_RE.test(dataURL) || dataURL.length > MAX_DATA) throw new Error('bad photo');
  return tx('readwrite', (s) => s.put(dataURL, key));
};
export const deletePhoto = (key) => tx('readwrite', (s) => s.delete(key));

// قصّ من النص أفقيًا، ومن فوق شوي عموديًا (الوجوه عادة فوق).
export function cropBox(w, h, outW = OUT_W, outH = OUT_H) {
  const want = outW / outH;
  if (w / h > want) {
    const cw = h * want;
    return { sx: (w - cw) / 2, sy: 0, sw: cw, sh: h };
  }
  const ch = w / want;
  return { sx: 0, sy: (h - ch) * 0.25, sw: w, sh: ch };
}

async function decode(file) {
  if (globalThis.createImageBitmap) {
    try { return await createImageBitmap(file); } catch { /* بنجرّب الطريقة التانية */ }
  }
  const url = URL.createObjectURL(file);
  try {
    const im = new Image();
    im.src = url;
    await im.decode();
    return im;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function fileToCardImage(file) {
  if (!file || !/^image\//.test(file.type)) throw new Error('not an image');
  const im = await decode(file);
  const w = im.width || im.naturalWidth, h = im.height || im.naturalHeight;
  const b = cropBox(w, h);
  const cv = document.createElement('canvas');
  cv.width = OUT_W; cv.height = OUT_H;
  const ctx = cv.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(im, b.sx, b.sy, b.sw, b.sh, 0, 0, OUT_W, OUT_H);
  if (im.close) im.close();
  return cv.toDataURL('image/jpeg', 0.84);
}

export function exportPack(photos) {
  const blob = new Blob([JSON.stringify({ app: 'shadda-photos', v: 1, photos })], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'shadda-photos.json';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

// بيرجّع الصور الصالحة بس من ملف مستورد
export function parsePack(text) {
  const j = JSON.parse(text);
  if (!j || j.app !== 'shadda-photos' || typeof j.photos !== 'object') throw new Error('bad pack');
  const out = {};
  for (const [k, v] of Object.entries(j.photos)) {
    if (KEY_RE.test(k) && typeof v === 'string' && v.length <= MAX_DATA && DATA_RE.test(v)) out[k] = v;
  }
  return out;
}
