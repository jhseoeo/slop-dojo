// Usage: node check-artifacts.mjs <baseUrl> [origin]
//   e.g. node check-artifacts.mjs https://pub-xxxx.r2.dev/go1.27.4/ https://slop-dojo.vercel.app
// Checks that hosted runner artifacts load the way the browser runner loads them
// (packages/go-runner/src/artifacts.ts): manifest, then every file with ?sha=<hash>,
// verified by sha256 of the decoded body. Also checks CORS for the given origin.
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const [rawBase, origin = 'https://example.com'] = process.argv.slice(2)
if (!rawBase) {
  console.error('usage: node check-artifacts.mjs <baseUrl> [origin]')
  process.exit(2)
}
const base = rawBase.endsWith('/') ? rawBase : rawBase + '/'
const problems = []
const fail = (msg) => problems.push(msg)

function corsOk(res) {
  const allow = res.headers.get('access-control-allow-origin')
  return allow === '*' || allow === origin
}

const mres = await fetch(base + 'manifest.json', { headers: { Origin: origin }, cache: 'no-store' })
if (!mres.ok) {
  console.error(`FAIL manifest.json: HTTP ${mres.status}`)
  process.exit(1)
}
if (!corsOk(mres)) fail(`manifest.json: no CORS header for ${origin} (access-control-allow-origin: ${mres.headers.get('access-control-allow-origin')})`)
const manifest = await mres.json()

// The hosted manifest should match the local build when there is one.
const here = dirname(fileURLToPath(import.meta.url))
try {
  const local = JSON.parse(readFileSync(join(here, 'dist', manifest.goVersion, 'manifest.json'), 'utf8'))
  if (JSON.stringify(local.files) !== JSON.stringify(manifest.files)) fail('manifest.json differs from the local build (toolchain/go/dist)')
} catch {
  console.log(`note: no local build for ${manifest.goVersion}, skipping the local comparison`)
}

for (const [name, { bytes, sha256 }] of Object.entries(manifest.files)) {
  const res = await fetch(`${base}${name}?sha=${sha256}`, { headers: { Origin: origin } })
  if (!res.ok) {
    fail(`${name}: HTTP ${res.status}`)
    continue
  }
  const encoding = res.headers.get('content-encoding')
  const body = new Uint8Array(await res.arrayBuffer())
  const got = createHash('sha256').update(body).digest('hex')
  const notes = []
  if (!corsOk(res)) notes.push(`no CORS header for ${origin}`)
  if (got !== sha256) {
    notes.push(`sha256 mismatch (got ${body.length} bytes, want ${bytes})`)
    if (encoding) notes.push(`content-encoding: ${encoding} — the stored object must not carry a Content-Encoding`)
  }
  if (notes.length) fail(`${name}: ${notes.join('; ')}`)
  else console.log(`ok   ${name} (${body.length} bytes${encoding ? `, sent as ${encoding}` : ''})`)
}

if (problems.length) {
  for (const p of problems) console.error(`FAIL ${p}`)
  process.exit(1)
}
console.log(`all artifacts load from ${base} for origin ${origin}`)
