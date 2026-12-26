#!/bin/zsh -l
# Double-click to start. The first run installs what is missing.
cd "$(dirname "$0")" || exit 1
for c in node ffmpeg; do
  command -v $c >/dev/null || { echo "$c নেই। আগে ইনস্টল করো: brew install $c"; read -k1; exit 1; }
done
[ -d node_modules ] || npm install --no-audit --no-fund
.venv/bin/python -c "import edge_tts, onnxruntime" 2>/dev/null || { python3 -m venv .venv && .venv/bin/pip -q install -r requirements.txt; }
[ -x bin/cutout ] || swiftc -O bin/cutout.swift -o bin/cutout
if curl -s -m 2 http://localhost:4310/api/health >/dev/null; then open http://localhost:4310; exit; fi
(sleep 1.5; open http://localhost:4310) &
exec node server.js
