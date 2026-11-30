// compile + link Go inside WASI. 브라우저 안전(Node API 없음).
import type { Inode } from '@bjorn3/browser_wasi_shim'
import { parseDiagnostics } from './diagnostics'
import { findImports } from './imports'
import { buildTree } from './tar'
import { findTestNames, generateTestMain, TEST_MAIN_FILE } from './testmain'
import type { BuildOutcome, Diagnostic, SourceFile, ToolchainArtifacts } from './types'
import { runWasi } from './wasi'

const NAME_RE = /^[A-Za-z0-9_]+\.go$/
const TOOL_OUTPUT_LIMIT = 1024 * 1024
const ENV = ['GOROOT=/goroot', 'HOME=/work']

export class GoToolchain {
  private readonly stdTree: Map<string, Inode>

  constructor(private readonly artifacts: ToolchainArtifacts) {
    this.stdTree = buildTree(artifacts.std) // 읽기 전용으로 모든 빌드가 공유
  }

  build(files: SourceFile[]): Promise<BuildOutcome> {
    return this.buildPackage(files)
  }

  // 학습자 파일 + 테스트 파일 + 생성한 zz_testmain.go를 한 main 패키지로 빌드한다.
  // 실행 시 args에 TEST_ARGS를 넘긴다.
  async buildTests(files: SourceFile[], testFiles: SourceFile[]): Promise<BuildOutcome> {
    if ([...files, ...testFiles].some((f) => f.name === TEST_MAIN_FILE)) {
      throw new Error(`${TEST_MAIN_FILE} is a reserved file name`)
    }
    const names = testFiles.flatMap((f) => findTestNames(f.content))
    if (names.length === 0) throw new Error('no tests found in test files')
    return this.buildPackage([...files, ...testFiles, { name: TEST_MAIN_FILE, content: generateTestMain(names) }])
  }

  private async buildPackage(files: SourceFile[]): Promise<BuildOutcome> {
    for (const f of files) {
      if (!NAME_RE.test(f.name)) throw new Error(`invalid source file name: ${f.name}`)
    }
    const sorted = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

    const unavailable = this.findUnavailable(sorted)
    if (unavailable.length > 0) return { ok: false, diagnostics: unavailable, raw: '' }

    const enc = new TextEncoder()
    const work = new Map<string, Uint8Array>()
    for (const f of sorted) work.set(f.name, enc.encode(f.content))
    work.set('importcfg', enc.encode(this.artifacts.importcfg))
    const workTree = buildTree(work)
    const dirs = { '/pkg': this.stdTree, '/work': workTree }

    const compile = await runWasi({
      module: this.artifacts.compile,
      args: ['-p', 'main', '-complete', '-importcfg', '/work/importcfg', '-o', '/work/main.a', ...sorted.map((f) => `/work/${f.name}`)],
      env: ENV,
      dirs,
      maxOutputBytes: TOOL_OUTPUT_LIMIT,
    })
    if (compile.exitCode !== 0) return failure(compile.stderr + compile.stdout)

    const link = await runWasi({
      module: this.artifacts.link,
      args: ['-importcfg', '/work/importcfg', '-buildmode=exe', '-o', '/work/main.wasm', '/work/main.a'],
      env: ENV,
      dirs,
      maxOutputBytes: TOOL_OUTPUT_LIMIT,
    })
    if (link.exitCode !== 0) return failure(link.stderr + link.stdout)

    const out = workTree.get('main.wasm') as { data?: Uint8Array } | undefined
    if (!out?.data) return failure('E_NO_LINK_OUTPUT')
    return { ok: true, wasm: out.data }
  }

  private findUnavailable(files: SourceFile[]): Diagnostic[] {
    const available = new Set(this.artifacts.packages)
    const out: Diagnostic[] = []
    for (const f of files) {
      for (const pkg of findImports(f.content)) {
        if (pkg === 'unsafe' || available.has(pkg) || out.some((d) => d.file === f.name && d.pkg === pkg)) continue
        out.push({ file: f.name, line: importLine(f.content, pkg), column: 1, message: pkg, code: 'unavailable-package', pkg })
      }
    }
    return out
  }
}

function failure(raw: string): BuildOutcome {
  return { ok: false, diagnostics: parseDiagnostics(raw), raw }
}

// import 문자열("pkg" 또는 `pkg`)이 처음 나오는 줄(1-based). 못 찾으면 1.
function importLine(source: string, pkg: string): number {
  const lines = source.split('\n')
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.includes(`"${pkg}"`) || lines[i]!.includes('`' + pkg + '`')) return i + 1
  }
  return 1
}
