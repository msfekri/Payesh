TinyASR WebAssembly Runtime (GPL-3.0-or-later)
================================================
Place ONLY the official browser WebAssembly files from:
  https://github.com/dkaraush/tinyasr
  (Demo: https://dkaraush.github.io/tinyasr/web/)

Required filenames in this folder:
  - tinyasr.js   (must export default init(wasmUrl) and transcribePcm16k(pcmFloat32, modelBytes, vadBytes))
  - tinyasr.wasm

The Persian model weights (shenava-rizeh-v1.6.tzf ~34MB) and silero_vad.onnx (~2MB)
are downloaded on demand directly from the official Hugging Face repository:
  https://huggingface.co/Reza2kn/Shenava-Rizeh-v1.6
and cached in the browser's Cache API (never committed to this repository).
