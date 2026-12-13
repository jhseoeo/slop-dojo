#!/usr/bin/env bash
# toolchain/go/dist/go1.27.4 → public/artifacts/go1.27.4 (로컬 개발·e2e용, git에 넣지 않는다).
# 심볼릭 링크 대신 복사한다: 정적 서빙이 링크를 따라가는지에 기대지 않는다.
set -euo pipefail
here="$(cd "$(dirname "$0")/.." && pwd)"
src="$here/../../toolchain/go/dist/go1.27.4"
dst="$here/public/artifacts/go1.27.4"
if [ ! -f "$src/manifest.json" ]; then
  echo "Go toolchain artifacts not found at $src. Run 'pnpm toolchain:build' at the repo root first." >&2
  exit 1
fi
mkdir -p "$dst"
rsync -a --delete "$src/" "$dst/"
