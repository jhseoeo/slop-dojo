// compile + link Go inside WASI. 브라우저 안전(Node API 없음).
import type { Inode } from '@bjorn3/browser_wasi_shim'
import { parseDiagnostics } from './diagnostics'
import { findImports } from './imports'
import { buildTree } from './tar'
import { findTestNames, findUnsupportedTests, generateTestMain, LEARNER_PKG } from './testmain'
import type { BuildOutcome, Diagnostic, SourceFile, ToolchainArtifacts } from './types'
import { runWasi } from './wasi'
import { codedError } from './workers/protocol'

const NAME_RE = /^[A-Za-z0-9_]+\.go$/
const TOOL_OUTPUT_LIMIT = 1024 * 1024
const ENV = ['GOROOT=/goroot', 'HOME=/work']

export class GoToolchain {
  private readonly stdTree: Map<string, Inode>

  constructor(private readonly artifacts: ToolchainArtifacts) {
    this.stdTree = buildTree(artifacts.std) // 읽기 전용으로 모든 빌드가 공유
  }

  build(files: SourceFile[]): Promise<BuildOutcome> {
    return this.buildProgram(files)
  }

  // go test의 패키지 분리: 학습자 파일 + 테스트 파일을 import 경로 LEARNER_PKG로 컴파일하고
  // (패키지 절은 package main 그대로), 생성한 testmain을 별도의 main 패키지로 컴파일해 링크한다.
  // 그래서 학습자 코드의 func main은 testmain과 겹치지 않고, func init은 import될 때 돈다.
  // 실행 시 args에 TEST_ARGS를 넘긴다.
  async buildTests(files: SourceFile[], testFiles: SourceFile[]): Promise<BuildOutcome> {
    const unsupported = testFiles.flatMap((f) => findUnsupportedTests(f.content))
    if (unsupported.length > 0) throw new Error(`E_UNSUPPORTED_TEST ${unsupported[0]}`)
    const names = testFiles.flatMap((f) => findTestNames(f.content))
    if (names.length === 0) throw new Error('E_NO_TESTS')
    return this.buildProgram([...files, ...testFiles], generateTestMain(names))
  }

  // testMain이 없으면 files가 main 패키지다. 있으면 files는 LEARNER_PKG, testMain이 main 패키지다.
  private async buildProgram(files: SourceFile[], testMain?: string): Promise<BuildOutcome> {
    for (const f of files) {
      if (!NAME_RE.test(f.name)) throw new Error(`E_INVALID_FILE_NAME ${f.name}`)
    }
    const sorted = [...files].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))

    const unavailable = this.findUnavailable(sorted)
    if (unavailable.length > 0) return { ok: false, diagnostics: unavailable, raw: '' }

    // /work에는 학습자 파일(이름은 NAME_RE라 아래 고정 이름과 겹치지 않는다)과 빌드 산출물만 둔다.
    const enc = new TextEncoder()
    const work = new Map<string, Uint8Array>()
    for (const f of sorted) work.set(f.name, enc.encode(f.content))
    work.set('importcfg', enc.encode(this.artifacts.importcfg))
    if (testMain !== undefined) {
      work.set('_testmain/main.go', enc.encode(testMain))
      const cfg = this.artifacts.importcfg.replace(/\n?$/, '\n') + `packagefile ${LEARNER_PKG}=/work/${LEARNER_PKG}.a\n`
      work.set('_testmain/importcfg', enc.encode(cfg))
    }
    const workTree = buildTree(work)
    const dirs = { '/pkg': this.stdTree, '/work': workTree }
    const tool = async (module: WebAssembly.Module, args: string[]): Promise<BuildOutcome | undefined> => {
      const r = await runWasi({ module, args, env: ENV, dirs, maxOutputBytes: TOOL_OUTPUT_LIMIT })
      if (r.exitCode === 0) return undefined
      // 도구 자체가 트랩(메모리 부족 등)으로 끝났다: 학습자 코드의 오류가 아니다. 엔진 메시지는 cause로만.
      // (출력 상한으로 잘린 경우도 -1이지만 그것은 컴파일러가 쓴 진단이므로 compile-error로 둔다.)
      if (r.exitCode === -1 && !r.truncated) throw codedError('E_TOOLCHAIN_TRAP', (r.stderr + r.stdout).trim())
      return failure(r.stderr + r.stdout)
    }
    const srcs = sorted.map((f) => `/work/${f.name}`)

    let mainArchive = '/work/main.a'
    let linkCfg = '/work/importcfg'
    if (testMain === undefined) {
      const c = await tool(this.artifacts.compile, ['-p', 'main', '-complete', '-importcfg', '/work/importcfg', '-o', mainArchive, ...srcs])
      if (c) return c
    } else {
      const learner = `/work/${LEARNER_PKG}.a`
      const c1 = await tool(this.artifacts.compile, ['-p', LEARNER_PKG, '-complete', '-importcfg', '/work/importcfg', '-o', learner, ...srcs])
      if (c1) return c1
      linkCfg = '/work/_testmain/importcfg'
      mainArchive = '/work/_testmain/main.a'
      const c2 = await tool(this.artifacts.compile, ['-p', 'main', '-complete', '-importcfg', linkCfg, '-o', mainArchive, '/work/_testmain/main.go'])
      if (c2) return c2
    }

    const l = await tool(this.artifacts.link, ['-importcfg', linkCfg, '-buildmode=exe', '-o', '/work/main.wasm', mainArchive])
    if (l) return l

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
