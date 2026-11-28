// QR: توليد (qrcode-generator، MIT) ومسح (BarcodeDetector إذا موجود، وإلا jsQR، Apache-2.0).
// المكتبات محلية بمجلد vendor ومخزّنة للأوفلاين.

const loaded = {};
function loadScript(src) {
  if (!loaded[src]) {
    loaded[src] = new Promise((res, rej) => {
      const s = document.createElement('script');
      s.src = src;
      s.onload = res;
      s.onerror = () => { delete loaded[src]; rej(new Error('load ' + src)); };
      document.head.appendChild(s);
    });
  }
  return loaded[src];
}

export async function qrSVG(text) {
  await loadScript('vendor/qrcode.js');
  const q = globalThis.qrcode(0, 'L');
  q.addData(text);
  q.make();
  return q.createSvgTag({ cellSize: 4, margin: 3, scalable: true });
}

export const canScan = () => !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

// بيشغّل الكاميرا على video وبيستنّى QR. بيرجّع دالة لإيقاف الكاميرا.
export async function startScan(video, onResult, onError) {
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
  } catch (e) {
    onError && onError(e);
    return () => {};
  }
  let stopped = false;
  const stop = () => { stopped = true; stream.getTracks().forEach((t) => t.stop()); };
  video.setAttribute('playsinline', '');
  video.muted = true;
  video.srcObject = stream;
  try { await video.play(); } catch { /* */ }

  let det = null;
  if ('BarcodeDetector' in globalThis) {
    try {
      const f = await globalThis.BarcodeDetector.getSupportedFormats();
      if (f.includes('qr_code')) det = new globalThis.BarcodeDetector({ formats: ['qr_code'] });
    } catch { /* */ }
  }
  if (!det) {
    try { await loadScript('vendor/jsQR.js'); } catch (e) { onError && onError(e); }
  }
  const cv = document.createElement('canvas');
  const ctx = cv.getContext('2d', { willReadFrequently: true });

  const tick = async () => {
    if (stopped) return;
    try {
      if (video.readyState >= 2 && video.videoWidth) {
        let text = null;
        if (det) {
          const r = await det.detect(video);
          if (r && r[0]) text = r[0].rawValue;
        } else if (globalThis.jsQR) {
          const w = 640, h = Math.round((video.videoHeight * w) / video.videoWidth);
          cv.width = w; cv.height = h;
          ctx.drawImage(video, 0, 0, w, h);
          const r = globalThis.jsQR(ctx.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' });
          if (r) text = r.data;
        }
        if (text && text.startsWith('SH1.')) { stop(); onResult(text); return; }
      }
    } catch { /* بنكمّل نحاول */ }
    setTimeout(tick, 150);
  };
  tick();
  return stop;
}
