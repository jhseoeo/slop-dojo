#!/usr/bin/env bash
# Usage: publish-r2.sh <bucket> [goVersion]   e.g. publish-r2.sh slop-dojo-runner go1.27.4
# Uploads the browser toolchain (toolchain/go/dist/<goVersion>/) to a Cloudflare R2 bucket
# under <goVersion>/ and applies the CORS policy in r2-cors.json.
#
# Needs: `pnpm toolchain:build` done, and Cloudflare login (`pnpm dlx wrangler@4 login`).
# Content-Encoding is never set: std.tar.gz must arrive as the gzip bytes themselves,
# otherwise the browser unpacks it and the sha256 check fails (E_HASH_MISMATCH).
set -euo pipefail

BUCKET="${1:?usage: publish-r2.sh <bucket> [goVersion]}"
GO_VERSION="${2:-go1.27.4}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DIST="$HERE/dist/$GO_VERSION"
WRANGLER=(pnpm dlx wrangler@4)

if [ ! -f "$DIST/manifest.json" ]; then
  echo "No toolchain at $DIST. Run 'pnpm toolchain:build' at the repo root first." >&2
  exit 1
fi

put() { # put <file> <content-type> <cache-control>
  echo "upload $GO_VERSION/$1"
  "${WRANGLER[@]}" r2 object put "$BUCKET/$GO_VERSION/$1" --remote \
    --file "$DIST/$1" --content-type "$2" --cache-control "$3"
}

# Files are fetched as <name>?sha=<hash>, so a new build never hits an old cached copy.
IMMUTABLE="public, max-age=31536000, immutable"
put compile.wasm application/wasm "$IMMUTABLE"
put link.wasm application/wasm "$IMMUTABLE"
put std.tar.gz application/gzip "$IMMUTABLE"
put importcfg "text/plain; charset=utf-8" "$IMMUTABLE"
# Upload the manifest last: it names the files above, so it must not appear before them.
put manifest.json application/json "no-cache"

echo "apply CORS policy"
"${WRANGLER[@]}" r2 bucket cors set "$BUCKET" --file "$HERE/r2-cors.json" --force

cat <<MSG

Uploaded. Next:
  1. Public URL: enable the r2.dev URL (pnpm dlx wrangler@4 r2 bucket dev-url enable $BUCKET)
     or connect a custom domain in the Cloudflare dashboard.
  2. Check it: pnpm artifacts:check https://<public-host>/$GO_VERSION/
  3. Set NEXT_PUBLIC_GO_ARTIFACTS_URL=https://<public-host>/$GO_VERSION/ on Vercel and redeploy.
MSG
