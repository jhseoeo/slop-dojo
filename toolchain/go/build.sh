#!/usr/bin/env bash
# Usage: build.sh <goVersion>   e.g. build.sh go1.27.4
# Builds cmd/compile and cmd/link for wasip1/wasm plus the std library export archives.
set -euo pipefail

GO_VERSION="${1:?usage: build.sh <goVersion>}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OUT="$HERE/dist/$GO_VERSION"

export GOTOOLCHAIN="$GO_VERSION"
export GOOS=wasip1 GOARCH=wasm

rm -rf "$OUT"
mkdir -p "$OUT"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

echo "building cmd/compile and cmd/link with $(GOOS= GOARCH= go version)"
go build -trimpath -ldflags=-s -o "$OUT/compile.wasm" cmd/compile
go build -trimpath -ldflags=-s -o "$OUT/link.wasm" cmd/link

echo "collecting std export archives"
# shellcheck disable=SC2046
go list -export -deps -f '{{if .Export}}{{.ImportPath}}={{.Export}}{{end}}' $(cat "$HERE/packages.txt") \
  | LC_ALL=C sort -t= -k1,1 > "$WORK/exports.txt"

mkdir -p "$WORK/pkg"
: > "$OUT/importcfg"
: > "$WORK/packages.txt"
while IFS== read -r path file; do
  mkdir -p "$WORK/pkg/$(dirname "$path")"
  cp "$file" "$WORK/pkg/$path.a"
  echo "packagefile $path=/pkg/$path.a" >> "$OUT/importcfg"
  echo "$path" >> "$WORK/packages.txt"
done < "$WORK/exports.txt"

# Reproducible std.tar.gz: same inputs -> same bytes (same sha256), so a rebuild does not invalidate
# browser caches. Regular-file entries only, sorted by name, fixed mtime/mode, owner 0:0 with no names,
# ustar format (no pax atime/xattr records), and gzip -n (no name/timestamp in the gzip header).
find "$WORK/pkg" -type f -exec chmod 644 {} +
find "$WORK/pkg" -type f -exec env TZ=UTC touch -t 200001010000 {} +
(cd "$WORK/pkg" && find . -type f | LC_ALL=C sort) > "$WORK/files.txt"
if tar --version 2>/dev/null | grep -q 'GNU tar'; then
  tar -C "$WORK/pkg" --format=ustar --no-recursion --owner=0 --group=0 --numeric-owner \
    -cf - -T "$WORK/files.txt"
else # bsdtar (macOS)
  COPYFILE_DISABLE=1 tar -C "$WORK/pkg" --format=ustar --no-recursion --uid 0 --gid 0 --numeric-owner \
    --no-xattrs --no-acls --no-fflags -cf - -T "$WORK/files.txt"
fi | gzip -n > "$OUT/std.tar.gz"

echo "writing manifest.json"
{
  printf '{\n  "goVersion": "%s",\n  "packages": [\n' "$(go version | awk '{print $3}')"
  sed 's/.*/    "&",/' "$WORK/packages.txt" | sed '$ s/,$//'
  printf '  ],\n  "files": {\n'
  first=1
  for f in compile.wasm link.wasm std.tar.gz importcfg; do
    [ "$first" = 1 ] || printf ',\n'
    first=0
    printf '    "%s": { "bytes": %s, "sha256": "%s" }' \
      "$f" "$(wc -c < "$OUT/$f" | tr -d ' ')" "$(shasum -a 256 "$OUT/$f" | awk '{print $1}')"
  done
  printf '\n  }\n}\n'
} > "$OUT/manifest.json"

echo "done: $OUT"
