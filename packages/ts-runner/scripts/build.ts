// 브라우저가 내려받는 파일을 만든다: dist/ts<버전>/{typescript.js, libs.json, sandbox.js, manifest.json}.
//   node scripts/build.ts [복사할 폴더]   복사할 폴더(예: apps/web/public/artifacts)에 dist의 내용을 넣는다
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import ts from 'typescript'
import { readLibs } from '../host/libs.ts'
import type { FileName, Manifest } from '../src/artifacts.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const name = `ts${ts.version}`
const dist = join(root, 'dist', name)

const bundle = async (contents: string, options: { globalName?: string }) => {
  const r = await build({
    stdin: { contents, resolveDir: root, loader: 'ts' },
    bundle: true,
    minify: true,
    format: 'iife',
    platform: 'browser',
    target: 'es2022',
    write: false,
    legalComments: 'inline',
    // typescript.js는 Node에서만 이것을 부른다. 브라우저에서는 닿지 않는 자리다.
    external: ['fs', 'path', 'os', 'crypto', 'perf_hooks', 'inspector', 'source-map-support', 'module', 'url'],
    logLevel: 'warning',
    ...options,
  })
  return r.outputFiles[0]!.text
}

const files: Record<FileName, string> = {
  'typescript.js': await bundle(`module.exports = require('typescript')`, { globalName: 'typescript' }),
  'libs.json': JSON.stringify(readLibs()),
  'sandbox.js': await bundle(`import './src/workers/sandbox.worker.ts'`, {}),
}

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
const manifest: Manifest = { typescript: ts.version, files: {} as Manifest['files'] }
const kb = (n: number) => `${(n / 1000).toFixed(0)}KB`.padStart(8)
for (const [file, text] of Object.entries(files) as [FileName, string][]) {
  const bytes = Buffer.from(text)
  writeFileSync(join(dist, file), bytes)
  manifest.files[file] = { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
  if (process.argv.includes('--sizes')) {
    const br = brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
    console.log(`${file.padEnd(14)} ${kb(bytes.length)}  gzip -9 ${kb(gzipSync(bytes, { level: 9 }).length)}  brotli 11 ${kb(br.length)}`)
  }
}
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')

const copyTo = process.argv[2]
if (copyTo && !copyTo.startsWith('--')) {
  const to = join(resolve(copyTo), name)
  rmSync(to, { recursive: true, force: true })
  cpSync(dist, to, { recursive: true })
}
console.log(`ts-runner: ${name} → ${copyTo && !copyTo.startsWith('--') ? copyTo : dist}`)
