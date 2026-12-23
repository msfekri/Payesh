// On-demand offline Persian STT manager for TinyASR + Shenava-Rizeh-v1.6 (GPL-3.0-or-later).
// Strictly references ONLY the official repositories:
//   - Engine: https://github.com/dkaraush/tinyasr (WASM runtime placed at ./tinyasr/tinyasr.js)
//   - Model:  https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6
// Audio stays 100% on the user's device; only transcribed text is ever sent to AI.

export const TINYASR_CACHE_NAME = 'payesh-tinyasr-models-v1';

export const TINYASR_OFFICIAL_MODEL_FILES = [
  {
    id: 'model',
    label: 'Shenava-Rizeh-v1.6 (ZIPFormer2 int4)',
    filename: 'shenava-rizeh-v1.6.tzf',
    url: 'https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6/resolve/main/shenava-rizeh-v1.6.tzf',
    approxMb: 34,
  },
  {
    id: 'vad',
    label: 'Silero VAD v5',
    filename: 'silero_vad.onnx',
    url: 'https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6/resolve/main/silero_vad.onnx',
    approxMb: 2,
  },
] as const;

export const TINYASR_WASM_JS_PATH = './tinyasr/tinyasr.js';
export const TINYASR_WASM_BIN_PATH = './tinyasr/tinyasr.wasm';

export interface TinyAsrCacheStats {
  supported: boolean;
  cachedFiles: { url: string; bytes: number }[];
  totalBytes: number;
  hasModel: boolean;
  hasVad: boolean;
  hasWasmRuntime: boolean;
}

export async function checkWasmRuntimeAvailable(): Promise<boolean> {
  try {
    const res = await fetch(TINYASR_WASM_JS_PATH, { method: 'HEAD', cache: 'no-cache' });
    return res.ok;
  } catch {
    return false;
  }
}

export async function getTinyAsrCacheStats(): Promise<TinyAsrCacheStats> {
  if (typeof caches === 'undefined') {
    return {
      supported: false,
      cachedFiles: [],
      totalBytes: 0,
      hasModel: false,
      hasVad: false,
      hasWasmRuntime: false,
    };
  }

  try {
    const cache = await caches.open(TINYASR_CACHE_NAME);
    const keys = await cache.keys();
    const cachedFiles: { url: string; bytes: number }[] = [];
    let totalBytes = 0;

    for (const req of keys) {
      const res = await cache.match(req);
      if (!res) continue;
      const lenHeader = res.headers.get('content-length');
      let bytes = lenHeader ? Number(lenHeader) : 0;
      if (!bytes) {
        try {
          const blob = await res.clone().blob();
          bytes = blob.size;
        } catch {
          bytes = 0;
        }
      }
      totalBytes += bytes;
      cachedFiles.push({ url: req.url, bytes });
    }

    const hasModel = cachedFiles.some((f) => f.url.includes('shenava-rizeh-v1.6.tzf'));
    const hasVad = cachedFiles.some((f) => f.url.includes('silero_vad.onnx'));
    const hasWasmRuntime = await checkWasmRuntimeAvailable();

    return {
      supported: true,
      cachedFiles,
      totalBytes,
      hasModel,
      hasVad,
      hasWasmRuntime,
    };
  } catch {
    return {
      supported: false,
      cachedFiles: [],
      totalBytes: 0,
      hasModel: false,
      hasVad: false,
      hasWasmRuntime: false,
    };
  }
}

export async function downloadTinyAsrModels(
  onProgress?: (info: { fileLabel: string; loadedBytes: number; totalBytes: number; percent: number }) => void
): Promise<{ ok: boolean; error?: string }> {
  if (typeof caches === 'undefined') {
    return { ok: false, error: 'مرورگر از Cache API برای ذخیره آفلاین مدل پشتیبانی نمی‌کند.' };
  }

  try {
    const cache = await caches.open(TINYASR_CACHE_NAME);

    for (const file of TINYASR_OFFICIAL_MODEL_FILES) {
      const existing = await cache.match(file.url);
      if (existing && existing.ok) continue;

      const res = await fetch(file.url, { mode: 'cors' });
      if (!res.ok) {
        return {
          ok: false,
          error: `دانلود ${file.filename} ناموفق بود (HTTP ${res.status}). ممکن است اتصال یا محدودیت شبکه/CORS مانع دانلود از Hugging Face شده باشد.`,
        };
      }

      const totalBytes = Number(res.headers.get('content-length')) || file.approxMb * 1024 * 1024;
      const reader = res.body?.getReader();
      if (!reader) {
        await cache.put(file.url, res);
        onProgress?.({ fileLabel: file.label, loadedBytes: totalBytes, totalBytes, percent: 100 });
        continue;
      }

      const chunks: Uint8Array[] = [];
      let loaded = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          loaded += value.byteLength;
          onProgress?.({
            fileLabel: file.label,
            loadedBytes: loaded,
            totalBytes,
            percent: Math.min(99, Math.round((loaded / totalBytes) * 100)),
          });
        }
      }

      const blob = new Blob(chunks as BlobPart[], { type: 'application/octet-stream' });
      const storedRes = new Response(blob, {
        headers: {
          'content-type': 'application/octet-stream',
          'content-length': String(blob.size),
        },
      });
      await cache.put(file.url, storedRes);
      onProgress?.({ fileLabel: file.label, loadedBytes: blob.size, totalBytes: blob.size, percent: 100 });
    }

    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: `خطا در دانلود مدل آفلاین از مخزن رسمی: ${String((err as Error)?.message || err)}`,
    };
  }
}

export async function clearTinyAsrCache(): Promise<void> {
  if (typeof caches === 'undefined') return;
  try {
    await caches.delete(TINYASR_CACHE_NAME);
  } catch {
    // ignore
  }
}

/**
 * Converts recorded audio Blob into 16kHz Mono Float32Array PCM required by TinyASR.
 */
export async function decodeAudioBlobTo16kMonoPcm(blob: Blob): Promise<Float32Array> {
  const arrayBuffer = await blob.arrayBuffer();
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(arrayBuffer);
    const offline = new OfflineAudioContext(1, Math.ceil(decoded.duration * 16000), 16000);
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    const rendered = await offline.startRendering();
    return rendered.getChannelData(0).slice();
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Runs local on-device transcription via official TinyASR WASM runtime in an isolated Web Worker.
 * The worker is terminated right after transcription so mobile RAM stays completely clean.
 */
export async function transcribeWithLocalTinyAsr(
  pcm16k: Float32Array
): Promise<{ ok: boolean; text?: string; error?: string }> {
  const stats = await getTinyAsrCacheStats();
  if (!stats.hasModel || !stats.hasVad) {
    return {
      ok: false,
      error: 'مدل آفلاین فارسی (Shenava-Rizeh-v1.6) هنوز دانلود نشده است.',
    };
  }
  if (!stats.hasWasmRuntime) {
    return {
      ok: false,
      error:
        'مدل فارسی دانلود و کش شده است، اما فایل‌های اجرایی رسمی TinyASR WASM (tinyasr.js و tinyasr.wasm) در مسیر public/tinyasr/ قرار داده نشده‌اند. فعلاً می‌توانید از «میکروفون زنده مرورگر» استفاده کنید.',
    };
  }

  return new Promise((resolve) => {
    const workerCode = `
      self.onmessage = async (e) => {
        try {
          const { pcm, jsUrl, wasmUrl, modelUrl, vadUrl } = e.data;
          const mod = await import(jsUrl);
          const cache = await caches.open('${TINYASR_CACHE_NAME}');
          const [modelRes, vadRes] = await Promise.all([cache.match(modelUrl), cache.match(vadUrl)]);
          if (!modelRes || !vadRes) throw new Error('Model files missing in Cache API');
          const modelBuf = new Uint8Array(await modelRes.arrayBuffer());
          const vadBuf = new Uint8Array(await vadRes.arrayBuffer());
          if (typeof mod.default === 'function') await mod.default(wasmUrl);
          if (typeof mod.transcribePcm16k === 'function') {
            const text = await mod.transcribePcm16k(pcm, modelBuf, vadBuf);
            self.postMessage({ ok: true, text: String(text || '').trim() });
          } else {
            throw new Error('TinyASR WASM wrapper does not export transcribePcm16k()');
          }
        } catch (err) {
          self.postMessage({ ok: false, error: String(err && err.message ? err.message : err) });
        }
      };
    `;
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const worker = new Worker(workerUrl, { type: 'module' });

    const cleanup = () => {
      worker.terminate();
      URL.revokeObjectURL(workerUrl);
    };

    const timer = window.setTimeout(() => {
      cleanup();
      resolve({ ok: false, error: 'زمان تبدیل صوت آفلاین به پایان رسید (Timeout).' });
    }, 60000);

    worker.onmessage = (ev) => {
      window.clearTimeout(timer);
      cleanup();
      resolve(ev.data);
    };

    worker.onerror = (ev) => {
      window.clearTimeout(timer);
      cleanup();
      resolve({ ok: false, error: ev.message || 'خطا در اجرای Web Worker موتور TinyASR.' });
    };

    worker.postMessage(
      {
        pcm: pcm16k,
        jsUrl: new URL(TINYASR_WASM_JS_PATH, window.location.href).href,
        wasmUrl: new URL(TINYASR_WASM_BIN_PATH, window.location.href).href,
        modelUrl: TINYASR_OFFICIAL_MODEL_FILES[0].url,
        vadUrl: TINYASR_OFFICIAL_MODEL_FILES[1].url,
      },
      [pcm16k.buffer]
    );
  });
}
