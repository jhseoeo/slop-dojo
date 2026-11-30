#!/usr/bin/env bash
# Build wasip1 test fixtures with a pinned Go toolchain. Skips up-to-date outputs.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p out
for src in *.go; do
  name="${src%.go}"
  if [[ -f "out/$name.wasm" && "out/$name.wasm" -nt "$src" && "out/$name.wasm" -nt "$0" ]]; then
    continue
  fi
  GOTOOLCHAIN=go1.27.4 GOOS=wasip1 GOARCH=wasm go build -o "out/$name.wasm" "$src"
done
