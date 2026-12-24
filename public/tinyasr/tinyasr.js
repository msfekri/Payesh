// Official TinyASR WebAssembly ES module wrapper (GPL-3.0-or-later)
// Loads the official single-threaded SIMD128 binary `tinyasr.wasm` from:
//   https://github.com/dkaraush/tinyasr (web/tinyasr.wasm, API version 10)
// Designed for offline Persian transcription with Shenava-Rizeh-v1.6:
//   https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6

let wasmExports = null;
let wasmMemory = null;
let initPromise = null;

const textDecoder = new TextDecoder('utf-8');
const textEncoder = new TextEncoder();

function memU8() {
  return new Uint8Array(wasmMemory.buffer);
}

function readCString(ptr) {
  if (!ptr) return '';
  const bytes = memU8();
  let end = ptr;
  while (end < bytes.length && bytes[end] !== 0) end++;
  return textDecoder.decode(bytes.subarray(ptr, end));
}

function allocBytes(bytes) {
  const ptr = wasmExports.tinyasr_alloc(bytes.length);
  if (!ptr) throw new Error('tinyasr_alloc failed (out of memory)');
  memU8().set(bytes, ptr);
  return [ptr, bytes.length];
}

function allocCString(str) {
  return allocBytes(textEncoder.encode(str + '\0'));
}

function freeBuf(pair) {
  if (pair && pair[0]) {
    wasmExports.tinyasr_dealloc(pair[0], pair[1]);
  }
}

function withPcmF32(samples, fn) {
  const byteLen = samples.length * 4;
  const ptr = wasmExports.tinyasr_alloc(byteLen);
  if (!ptr) throw new Error('tinyasr_alloc failed for PCM buffer');
  new Float32Array(wasmMemory.buffer, ptr, samples.length).set(samples);
  try {
    return fn(ptr);
  } finally {
    wasmExports.tinyasr_dealloc(ptr, byteLen);
  }
}

function joinSegments(items) {
  let out = '';
  for (const item of items) {
    const t = typeof item === 'string' ? item : String(item && item.text ? item.text : '');
    if (!t) continue;
    if (item && item.join) {
      out += t;
    } else if (out.length === 0 || out.endsWith('\n') || out.endsWith(' ')) {
      out += t;
    } else {
      out += ' ' + t;
    }
  }
  return out.replace(/[ \t]+\n/g, '\n').replace(/\n[ \t]+/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
}

/**
 * Initializes the official TinyASR WASM binary.
 * @param {string} [wasmUrl] URL to tinyasr.wasm (defaults to ./tinyasr.wasm relative to this module)
 */
export default async function init(wasmUrl) {
  if (wasmExports) return wasmExports;
  if (initPromise) return initPromise;

  const targetUrl = wasmUrl || new URL('./tinyasr.wasm', import.meta.url).href;
  const imports = {
    env: {
      now: () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000,
    },
  };

  initPromise = (async () => {
    const res = await fetch(targetUrl);
    if (!res.ok) {
      throw new Error(`Failed to fetch tinyasr.wasm (HTTP ${res.status})`);
    }
    const buf = await res.arrayBuffer();
    const { instance } = await WebAssembly.instantiate(buf, imports);
    wasmExports = instance.exports;
    wasmMemory = wasmExports.memory;
    return wasmExports;
  })();

  try {
    return await initPromise;
  } catch (err) {
    initPromise = null;
    throw err;
  }
}

/**
 * Transcribes 16 kHz mono Float32 PCM audio entirely on-device using TinyASR WASM.
 * @param {Float32Array} pcmFloat32 Mono audio at 16000 Hz in [-1, 1]
 * @param {Uint8Array} modelBytes Contents of shenava-rizeh-v1.6.tzf
 * @param {Uint8Array} vadBytes Contents of silero_vad.onnx
 * @param {string} [lang='fa'] Language code (defaults to Persian 'fa')
 * @returns {Promise<string>} Transcribed UTF-8 text
 */
export async function transcribePcm16k(pcmFloat32, modelBytes, vadBytes, lang = 'fa') {
  if (!wasmExports) {
    await init();
  }
  const ex = wasmExports;

  const modelU8 = modelBytes instanceof Uint8Array ? modelBytes : new Uint8Array(modelBytes);
  const vadU8 = vadBytes instanceof Uint8Array ? vadBytes : new Uint8Array(vadBytes);
  const pcm = pcmFloat32 instanceof Float32Array ? pcmFloat32 : new Float32Array(pcmFloat32);

  if (pcm.length === 0) return '';

  const modelPair = allocBytes(modelU8);
  const vadPair = allocBytes(vadU8);
  const errBufLen = 512;
  const errPtr = ex.tinyasr_alloc(errBufLen);
  memU8()[errPtr] = 0;

  let modelsPtr = 0;
  let filePtr = 0;

  try {
    modelsPtr = ex.tinyasr_load(modelPair[0], modelPair[1], vadPair[0], vadPair[1], errPtr, errBufLen);
    const loadErr = readCString(errPtr);
    if (!modelsPtr) {
      throw new Error(loadErr || 'tinyasr_load failed to initialize model');
    }

    // Pick requested language if present in model, otherwise fallback to model's first language
    let chosenLang = lang || 'fa';
    const langCount = ex.tinyasr_lang_count(modelsPtr);
    if (langCount > 0) {
      const supported = [];
      for (let i = 0; i < langCount; i++) {
        supported.push(readCString(ex.tinyasr_lang(modelsPtr, i)));
      }
      const match = supported.find((code) => code.toLowerCase() === chosenLang.toLowerCase());
      chosenLang = match || supported[0];
    }

    const langPair = allocCString(chosenLang);
    memU8()[errPtr] = 0;
    try {
      // beam=0 uses TinyASR's default beam width (4) for higher Persian accuracy
      filePtr = ex.tinyasr_file_new(modelsPtr, langPair[0], 0, errPtr, errBufLen);
    } finally {
      freeBuf(langPair);
    }
    const fileErr = readCString(errPtr);
    if (!filePtr) {
      throw new Error(fileErr || 'tinyasr_file_new failed');
    }

    const words = [];
    const drain = () => {
      let jsonPtr;
      while ((jsonPtr = ex.tinyasr_file_next(filePtr))) {
        const raw = readCString(jsonPtr);
        if (!raw) continue;
        try {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            for (const item of parsed) words.push(item);
          }
        } catch {
          // ignore malformed partial JSON chunk
        }
      }
    };

    const CHUNK_SAMPLES = 80000; // 5 seconds at 16 kHz
    for (let off = 0; off < pcm.length; off += CHUNK_SAMPLES) {
      const chunk = pcm.subarray(off, Math.min(off + CHUNK_SAMPLES, pcm.length));
      withPcmF32(chunk, (pcmPtr) => ex.tinyasr_file_push(filePtr, pcmPtr, chunk.length));
      drain();
    }

    ex.tinyasr_file_finish(filePtr);
    drain();

    return joinSegments(words);
  } finally {
    if (filePtr) ex.tinyasr_file_free(filePtr);
    if (modelsPtr) ex.tinyasr_free(modelsPtr);
    freeBuf(modelPair);
    freeBuf(vadPair);
    if (errPtr) ex.tinyasr_dealloc(errPtr, errBufLen);
  }
}

/**
 * Creates a Telegram-style real-time streaming recognition session on-device.
 * Emits { committedText, openText, tailText, fullText } after every PCM chunk.
 * @param {Uint8Array} modelBytes Contents of shenava-rizeh-v1.6.tzf
 * @param {Uint8Array} vadBytes Contents of silero_vad.onnx
 * @param {string} [lang='fa'] Language code
 * @param {(update: { committedText: string; openText: string; tailText: string; fullText: string }) => void} [onUpdate]
 */
export async function createLiveSession(modelBytes, vadBytes, lang = 'fa', onUpdate) {
  if (!wasmExports) {
    await init();
  }
  const ex = wasmExports;

  const modelU8 = modelBytes instanceof Uint8Array ? modelBytes : new Uint8Array(modelBytes);
  const vadU8 = vadBytes instanceof Uint8Array ? vadBytes : new Uint8Array(vadBytes);

  const modelPair = allocBytes(modelU8);
  const vadPair = allocBytes(vadU8);
  const errBufLen = 512;
  const errPtr = ex.tinyasr_alloc(errBufLen);
  memU8()[errPtr] = 0;

  let modelsPtr = 0;
  let sessionPtr = 0;

  try {
    modelsPtr = ex.tinyasr_load(modelPair[0], modelPair[1], vadPair[0], vadPair[1], errPtr, errBufLen);
    const loadErr = readCString(errPtr);
    if (!modelsPtr) {
      throw new Error(loadErr || 'tinyasr_load failed to initialize model');
    }

    let chosenLang = lang || 'fa';
    const langCount = ex.tinyasr_lang_count(modelsPtr);
    if (langCount > 0) {
      const supported = [];
      for (let i = 0; i < langCount; i++) {
        supported.push(readCString(ex.tinyasr_lang(modelsPtr, i)));
      }
      const match = supported.find((code) => code.toLowerCase() === chosenLang.toLowerCase());
      chosenLang = match || supported[0];
    }

    const langPair = allocCString(chosenLang);
    memU8()[errPtr] = 0;
    try {
      // beam=1 (greedy) keeps live streaming responsive in single-threaded WASM
      sessionPtr = ex.tinyasr_session_new(modelsPtr, langPair[0], ex.tinyasr_clock(), 1, 0, errPtr, errBufLen);
    } finally {
      freeBuf(langPair);
    }
    const sessErr = readCString(errPtr);
    if (!sessionPtr) {
      throw new Error(sessErr || 'tinyasr_session_new failed');
    }
  } catch (err) {
    if (sessionPtr) ex.tinyasr_session_free(sessionPtr);
    if (modelsPtr) ex.tinyasr_free(modelsPtr);
    freeBuf(modelPair);
    freeBuf(vadPair);
    if (errPtr) ex.tinyasr_dealloc(errPtr, errBufLen);
    throw err;
  }

  let committedWords = [];
  let openWords = [];
  let tailWords = [];
  let closed = false;

  const emitSnapshot = () => {
    const committedText = joinSegments(committedWords);
    const openText = joinSegments(openWords);
    const tailText = joinSegments(tailWords);
    const fullText = [committedText, openText, tailText].filter(Boolean).join(' ').replace(/[ \t]{2,}/g, ' ').trim();
    const snap = { committedText, openText, tailText, fullText };
    if (typeof onUpdate === 'function') onUpdate(snap);
    return snap;
  };

  const applyEvents = (jsonPtr) => {
    if (!jsonPtr) return emitSnapshot();
    const raw = readCString(jsonPtr);
    if (!raw) return emitSnapshot();
    try {
      const events = JSON.parse(raw);
      if (Array.isArray(events)) {
        for (const ev of events) {
          if (ev.type === 'commit' && Array.isArray(ev.words)) {
            committedWords.push(...ev.words);
            openWords = [];
            tailWords = [];
          } else if (ev.type === 'replace' && Array.isArray(ev.words)) {
            committedWords = [...ev.words];
            openWords = [];
            tailWords = [];
          } else if (ev.type === 'partial') {
            openWords = Array.isArray(ev.open) ? ev.open : [];
            tailWords = Array.isArray(ev.tail) ? ev.tail : [];
          }
        }
      }
    } catch {
      // ignore malformed event chunk
    }
    return emitSnapshot();
  };

  return {
    push(pcmFloat32) {
      if (closed || !sessionPtr) return emitSnapshot();
      const pcm = pcmFloat32 instanceof Float32Array ? pcmFloat32 : new Float32Array(pcmFloat32);
      if (pcm.length === 0) return emitSnapshot();
      const jsonPtr = withPcmF32(pcm, (pcmPtr) => ex.tinyasr_session_push(sessionPtr, pcmPtr, pcm.length));
      return applyEvents(jsonPtr);
    },
    finish() {
      if (closed) return emitSnapshot();
      closed = true;
      let snap;
      try {
        if (sessionPtr) {
          const jsonPtr = ex.tinyasr_session_finish(sessionPtr);
          snap = applyEvents(jsonPtr);
        } else {
          snap = emitSnapshot();
        }
      } finally {
        if (sessionPtr) {
          ex.tinyasr_session_free(sessionPtr);
          sessionPtr = 0;
        }
        if (modelsPtr) {
          ex.tinyasr_free(modelsPtr);
          modelsPtr = 0;
        }
        freeBuf(modelPair);
        freeBuf(vadPair);
        if (errPtr) ex.tinyasr_dealloc(errPtr, errBufLen);
      }
      return snap;
    },
  };
}

export function getVersion() {
  return wasmExports ? wasmExports.tinyasr_version() : null;
}
