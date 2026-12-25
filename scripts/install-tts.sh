#!/usr/bin/env bash
# Cài giọng đọc AI: VieNeu-TTS (tiếng Việt) + Kokoro (tiếng Anh) vào .venv-tts, model Kokoro vào models/kokoro.
set -e
cd "$(dirname "$0")/.."
if command -v uv >/dev/null; then
  # uv tải Python 3.12 riêng vào .runtime/python: không phụ thuộc phiên bản Python hay gói python3-venv của hệ thống
  export UV_PYTHON_INSTALL_DIR="$PWD/.runtime/python"
  [ -x .venv-tts/bin/python ] || uv venv -q --seed --managed-python --python 3.12 .venv-tts
  uv pip install -q --python .venv-tts/bin/python vieneu kokoro-onnx soundfile
else
  python3 -m venv .venv-tts
  .venv-tts/bin/pip install -q --upgrade pip
  .venv-tts/bin/pip install -q vieneu kokoro-onnx soundfile
fi
mkdir -p models/kokoro
base=https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0
[ -f models/kokoro/kokoro-v1.0.int8.onnx ] || curl -fSL -o models/kokoro/kokoro-v1.0.int8.onnx $base/kokoro-v1.0.int8.onnx
[ -f models/kokoro/voices-v1.0.bin ] || curl -fSL -o models/kokoro/voices-v1.0.bin $base/voices-v1.0.bin
.venv-tts/bin/python tools/tts.py --list | head -c 200; echo
echo "TTS OK"
