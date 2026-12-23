// 브라우저가 내려받는 파일을 만든다: dist/py<Pyodide 버전>/{python.js, pyodide.asm.wasm, python_stdlib.zip, 휠 셋, NOTICE.txt, manifest.json}.
//   node scripts/build.ts [복사할 폴더]   복사할 폴더(예: apps/web/public/artifacts)에 dist의 내용을 넣는다
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'
import type { FileName, Manifest } from '../src/artifacts.ts'
import { WHEELS } from '../src/python.ts'

const root = fileURLToPath(new URL('..', import.meta.url))
const pyodide = (file: string) => readFileSync(new URL(import.meta.resolve(`pyodide/${file}`)))
const { version } = JSON.parse(pyodide('package.json').toString()) as { version: string }
const { info } = JSON.parse(pyodide('pyodide-lock.json').toString()) as { info: { python: string } }
const name = `py${version}`
const dist = join(root, 'dist', name)

const worker = await build({
  entryPoints: [join(root, 'src/workers/python.worker.ts')],
  bundle: true,
  minify: true,
  format: 'iife',
  platform: 'browser',
  target: 'es2022',
  write: false,
  legalComments: 'inline',
  loader: { '.py': 'text' },
  external: ['node:*', 'ws', 'fs', 'path', 'url', 'crypto', 'child_process', 'vm'], // Pyodide가 Node에서만 부른다
  define: { LOCK_INFO: JSON.stringify(info), 'import.meta.url': '"https://pyodide.invalid/"' },
  logLevel: 'warning',
})

const files = {
  'python.js': Buffer.from(worker.outputFiles[0]!.contents),
  'pyodide.asm.wasm': pyodide('pyodide.asm.wasm'),
  'python_stdlib.zip': pyodide('python_stdlib.zip'),
  ...Object.fromEntries(WHEELS.map((w) => [w, readFileSync(join(root, 'vendor', w))])),
} as Record<FileName, Buffer>

rmSync(dist, { recursive: true, force: true })
mkdirSync(dist, { recursive: true })
const manifest: Manifest = { python: info.python, pyodide: version, files: {} as Manifest['files'] }
const kb = (n: number) => `${(n / 1000).toFixed(0)}KB`.padStart(8)
for (const [file, bytes] of Object.entries(files) as [FileName, Buffer][]) {
  writeFileSync(join(dist, file), bytes)
  manifest.files[file] = { bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') }
  if (process.argv.includes('--sizes')) {
    const br = brotliCompressSync(bytes, { params: { [constants.BROTLI_PARAM_QUALITY]: 11 } })
    console.log(`${file.padEnd(34)} ${kb(bytes.length)}  gzip -9 ${kb(gzipSync(bytes, { level: 9 }).length)}  brotli 11 ${kb(br.length)}`)
  }
}
writeFileSync(join(dist, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n')
cpSync(join(root, 'NOTICE.txt'), join(dist, 'NOTICE.txt'))

const copyTo = process.argv[2]
if (copyTo && !copyTo.startsWith('--')) {
  const to = join(resolve(copyTo), name)
  rmSync(to, { recursive: true, force: true })
  cpSync(dist, to, { recursive: true })
}
console.log(`py-runner: ${name} (Python ${info.python}) → ${copyTo && !copyTo.startsWith('--') ? copyTo : dist}`)
