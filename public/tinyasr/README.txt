TinyASR WebAssembly Runtime (GPL-3.0-or-later)
================================================
Included official browser WebAssembly runtime files:
  - tinyasr.wasm : Official single-threaded SIMD128 build from
                   https://github.com/dkaraush/tinyasr/blob/main/web/tinyasr.wasm
                   (API version 10, compatible with GitHub Pages without COOP/COEP headers)
  - tinyasr.js   : Lightweight ES module wrapper matching tinyasr.wasm's C API
                   (exports default init(wasmUrl) and transcribePcm16k(pcmFloat32, modelBytes, vadBytes, lang))

The Persian model weights (shenava-rizeh-v1.6.tzf ~34 MB) and silero_vad.onnx (~2 MB)
are downloaded on demand directly from the official Hugging Face repository:
  https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6
and cached in the browser's Cache API (never committed to this repository).

License: GNU General Public License v3.0 or later (GPL-3.0-or-later).
