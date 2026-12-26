// On-demand offline Persian STT manager for TinyASR + Shenava-Rizeh-v1.6 (GPL-3.0-or-later).
// Strictly references ONLY the official repositories:
//   - Engine: https://github.com/dkaraush/tinyasr (WASM runtime placed at ./tinyasr/tinyasr.js)
//   - Model:  https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6
// Audio stays 100% on the user's device; only transcribed text is ever sent to AI.

export const TINYASR_CACHE_NAME = 'payesh-tinyasr-models-v1';

import { ensurePersistentStorage } from './safeStorage';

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
    const [jsRes, wasmRes] = await Promise.all([
      fetch(TINYASR_WASM_JS_PATH, { method: 'HEAD', cache: 'no-cache' }),
      fetch(TINYASR_WASM_BIN_PATH, { method: 'HEAD', cache: 'no-cache' }),
    ]);
    if (!jsRes.ok || !wasmRes.ok) return false;
    const jsType = (jsRes.headers.get('content-type') || '').toLowerCase();
    const wasmType = (wasmRes.headers.get('content-type') || '').toLowerCase();
    if (jsType.includes('text/html') || wasmType.includes('text/html')) return false;
    return true;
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

    await ensurePersistentStorage();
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

export interface LiveTinyAsrUpdate {
  committedText: string;
  openText: string;
  tailText: string;
  fullText: string;
}

export interface LiveTinyAsrController {
  stop: () => Promise<LiveTinyAsrUpdate>;
  cancel: () => void;
}

function downsampleTo16k(input: Float32Array, inputRate: number): Float32Array {
  if (inputRate === 16000) return input.slice();
  const ratio = inputRate / 16000;
  const outLen = Math.max(1, Math.round(input.length / ratio));
  const out = new Float32Array(outLen);
  let pos = 0;
  for (let i = 0; i < outLen; i++) {
    const nextPos = Math.min(input.length, Math.round((i + 1) * ratio));
    let sum = 0;
    let count = 0;
    for (let j = pos; j < nextPos; j++) {
      sum += input[j];
      count++;
    }
    out[i] = count > 0 ? sum / count : 0;
    pos = nextPos;
  }
  return out;
}

/**
 * Starts a Telegram-style real-time local streaming session using official TinyASR WASM.
 * Audio stays 100% on-device; only transcribed text is ever sent to AI.
 */
export async function startLiveTinyAsrSession(callbacks: {
  onReady?: () => void;
  onUpdate: (update: LiveTinyAsrUpdate) => void;
  onError: (errMsg: string) => void;
}): Promise<LiveTinyAsrController> {
  const stats = await getTinyAsrCacheStats();
  if (!stats.hasModel || !stats.hasVad) {
    throw new Error('مدل آفلاین فارسی (Shenava-Rizeh-v1.6) هنوز دانلود نشده است.');
  }
  if (!stats.hasWasmRuntime) {
    throw new Error('فایل‌های tinyasr.js و tinyasr.wasm در مسیر public/tinyasr/ در دسترس نیستند.');
  }

  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      channelCount: 1,
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    },
  });

  const workerCode = `
    let session = null;
    self.onmessage = async (e) => {
      const msg = e.data || {};
      try {
        if (msg.type === 'init') {
          const mod = await import(msg.jsUrl);
          const cache = await caches.open('${TINYASR_CACHE_NAME}');
          const [modelRes, vadRes] = await Promise.all([cache.match(msg.modelUrl), cache.match(msg.vadUrl)]);
          if (!modelRes || !vadRes) throw new Error('Model files missing in Cache API');
          const modelBuf = new Uint8Array(await modelRes.arrayBuffer());
          const vadBuf = new Uint8Array(await vadRes.arrayBuffer());
          if (typeof mod.default === 'function') await mod.default(msg.wasmUrl);
          if (typeof mod.createLiveSession !== 'function') {
            throw new Error('TinyASR wrapper does not export createLiveSession()');
          }
          session = await mod.createLiveSession(modelBuf, vadBuf, 'fa', (snap) => {
            self.postMessage({ type: 'update', snap });
          });
          self.postMessage({ type: 'ready' });
        } else if (msg.type === 'push' && session) {
          session.push(msg.pcm);
        } else if (msg.type === 'finish') {
          const snap = session ? session.finish() : { committedText: '', openText: '', tailText: '', fullText: '' };
          session = null;
          self.postMessage({ type: 'finished', snap });
        }
      } catch (err) {
        self.postMessage({ type: 'error', error: String(err && err.message ? err.message : err) });
      }
    };
  `;

  const workerBlob = new Blob([workerCode], { type: 'application/javascript' });
  const workerUrl = URL.createObjectURL(workerBlob);
  const worker = new Worker(workerUrl, { type: 'module' });

  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  const audioCtx = new AudioCtx();
  // Ensure context is resumed (Chrome Windows & mobile Safari requirement)
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume().catch(() => {});
  }

  const source = audioCtx.createMediaStreamSource(stream);
  // ScriptProcessorNode works reliably across Chrome Windows, Android & iOS Safari without external worklet files
  const processor = audioCtx.createScriptProcessor(4096, 1, 1);
  // Zero-gain node prevents mic echo while keeping ScriptProcessor actively running
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0;

  let isStopped = false;
  let isWorkerReady = false;
  const preReadyChunks: Float32Array[] = [];
  let pcmAccum: Float32Array[] = [];
  let pcmAccumLen = 0;
  let lastSnap: LiveTinyAsrUpdate = { committedText: '', openText: '', tailText: '', fullText: '' };
  let finishResolver: ((snap: LiveTinyAsrUpdate) => void) | null = null;

  const flushAccumToWorker = () => {
    if (pcmAccumLen === 0) return;
    const merged = new Float32Array(pcmAccumLen);
    let offset = 0;
    for (const c of pcmAccum) {
      merged.set(c, offset);
      offset += c.length;
    }
    pcmAccum = [];
    pcmAccumLen = 0;

    if (!isWorkerReady) {
      preReadyChunks.push(merged);
      return;
    }
    worker.postMessage({ type: 'push', pcm: merged }, [merged.buffer]);
  };

  processor.onaudioprocess = (ev) => {
    if (isStopped) return;
    const ch = ev.inputBuffer.getChannelData(0);
    const down = downsampleTo16k(ch, audioCtx.sampleRate);
    pcmAccum.push(down);
    pcmAccumLen += down.length;
    // Send ~300ms chunks (4800 samples at 16 kHz) for crisp Telegram-style live updates
    if (pcmAccumLen >= 4800) {
      flushAccumToWorker();
    }
  };

  const cleanupResources = () => {
    try {
      processor.onaudioprocess = null;
      source.disconnect();
      processor.disconnect();
      silentGain.disconnect();
    } catch {
      // ignore
    }
    stream.getTracks().forEach((tr) => tr.stop());
    void audioCtx.close().catch(() => {});
    worker.terminate();
    URL.revokeObjectURL(workerUrl);
  };

  worker.onmessage = (ev) => {
    const msg = ev.data || {};
    if (msg.type === 'ready') {
      isWorkerReady = true;
      for (const c of preReadyChunks) {
        worker.postMessage({ type: 'push', pcm: c }, [c.buffer]);
      }
      preReadyChunks.length = 0;
      callbacks.onReady?.();
    } else if (msg.type === 'update' && msg.snap) {
      lastSnap = msg.snap;
      callbacks.onUpdate(msg.snap);
    } else if (msg.type === 'finished') {
      const snap = msg.snap || lastSnap;
      lastSnap = snap;
      callbacks.onUpdate(snap);
      cleanupResources();
      finishResolver?.(snap);
      finishResolver = null;
    } else if (msg.type === 'error') {
      const errMsg = msg.error || 'خطا در اجرای لایو TinyASR.';
      callbacks.onError(errMsg);
      if (finishResolver) {
        cleanupResources();
        finishResolver(lastSnap);
        finishResolver = null;
      }
    }
  };

  worker.onerror = (ev) => {
    callbacks.onError(ev.message || 'خطا در Web Worker موتور TinyASR.');
    if (finishResolver) {
      cleanupResources();
      finishResolver(lastSnap);
      finishResolver = null;
    }
  };

  source.connect(processor);
  processor.connect(silentGain);
  silentGain.connect(audioCtx.destination);

  worker.postMessage({
    type: 'init',
    jsUrl: new URL(TINYASR_WASM_JS_PATH, window.location.href).href,
    wasmUrl: new URL(TINYASR_WASM_BIN_PATH, window.location.href).href,
    modelUrl: TINYASR_OFFICIAL_MODEL_FILES[0].url,
    vadUrl: TINYASR_OFFICIAL_MODEL_FILES[1].url,
  });

  return {
    stop: () => {
      if (isStopped) return Promise.resolve(lastSnap);
      isStopped = true;
      flushAccumToWorker();
      stream.getTracks().forEach((tr) => tr.stop());
      return new Promise<LiveTinyAsrUpdate>((resolve) => {
        finishResolver = resolve;
        const timeout = window.setTimeout(() => {
          if (finishResolver) {
            cleanupResources();
            finishResolver(lastSnap);
            finishResolver = null;
          }
        }, 10000);
        const origResolve = finishResolver;
        finishResolver = (snap) => {
          window.clearTimeout(timeout);
          origResolve(snap);
        };
        if (isWorkerReady) {
          worker.postMessage({ type: 'finish' });
        } else {
          window.clearTimeout(timeout);
          cleanupResources();
          resolve(lastSnap);
          finishResolver = null;
        }
      });
    },
    cancel: () => {
      isStopped = true;
      cleanupResources();
    },
  };
}
