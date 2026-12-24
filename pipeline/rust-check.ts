// content/rust의 코드를 이 컴퓨터의 Rust로 확인한다. Rust는 아직 열지 않아서 prolang validate가 모른다.
// 실행기가 생기면 규칙을 internal/validate로 옮기고 이 파일은 지운다. 형식과 규칙은 content/SCHEMA.md의 "Rust" 절에 있다.
//   node pipeline/rust-check.ts ~/.rustup/toolchains/nightly-2026-10-19-<컴퓨터>     rustc와 clippy가 있는 툴체인 폴더.
// rustfmt는 PATH의 것을 쓴다.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const TOOLCHAIN = process.argv[2]
if (!TOOLCHAIN) throw new Error('usage: node pipeline/rust-check.ts <toolchain dir>')
const PROBLEMS = join(import.meta.dirname, '../content/rust/problems')
const EDITION = ['--edition', '2024']
const out = mkdtempSync(join(tmpdir(), 'rust-check-'))
const errors: string[] = []

type Ran = { ok: boolean; stdout: string; stderr: string }
function run(cmd: string, args: string[]): Ran {
  const r = spawnSync(cmd, args, { encoding: 'utf8', timeout: 60_000 })
  if (r.error) throw r.error
  return { ok: r.status === 0, stdout: r.stdout, stderr: r.stderr }
}
const tool = (name: string, args: string[]) => run(join(TOOLCHAIN, 'bin', name), [...EDITION, ...args])

// 도구가 조용한가. clippy-driver는 rustc의 경고도 함께 낸다.
const quiet = (file: string, type: 'bin' | 'lib') => tool('clippy-driver', ['--crate-type', type, '--emit', 'metadata', '-D', 'warnings', '--out-dir', out, file])

function program(file: string): string {
  const exe = join(out, 'main')
  const built = tool('rustc', [file, '-o', exe])
  if (!built.ok) throw new Error(built.stderr)
  return execFileSync(exe, { encoding: 'utf8', timeout: 10_000 })
}

// lib.rs를 play라는 crate로 만들고 테스트 파일을 붙인다. 테스트 이름마다 통과했는지와 찍은 것을 준다.
function tests(lib: string, file: string): { passed: string[]; failed: string[]; stdout: string } {
  const built = tool('rustc', ['--crate-type', 'lib', '--crate-name', 'play', '--out-dir', out, lib])
  if (!built.ok) throw new Error(built.stderr)
  const exe = join(out, 'test')
  const linked = tool('rustc', ['--test', '-D', 'warnings', '--extern', `play=${join(out, 'libplay.rlib')}`, file, '-o', exe])
  if (!linked.ok) throw new Error(linked.stderr)
  const { stdout } = run(exe, ['--nocapture', '--test-threads=1'])
  const named = (how: string) => [...stdout.matchAll(new RegExp(`^test (\\w+) \\.\\.\\. (?:[^]*?\\n)??${how}$`, 'gm'))].map((m) => m[1]!)
  return { passed: named('ok'), failed: named('FAILED'), stdout }
}

for (const id of readdirSync(PROBLEMS).sort()) {
  const dir = join(PROBLEMS, id)
  const at = (p: string) => join(dir, p)
  const p = JSON.parse(readFileSync(at('problem.json'), 'utf8'))
  const fail = (why: string) => errors.push(`${id}: ${why}`)
  const before = errors.length
  for (const f of (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.rs'))) {
    if (!run('rustfmt', [...EDITION, '--check', at(f)]).ok) fail(`${f}: rustfmt`)
    if (/[ㄱ-힣]/.test(readFileSync(at(f), 'utf8'))) fail(`${f}: 한글`)
  }
  const wantQuiet = (f: string, type: 'bin' | 'lib') => {
    const r = quiet(at(f), type)
    if (!r.ok) fail(`${f}: 도구가 잡는다\n${r.stderr}`)
  }
  const wantAllPass = (lib: string, file: string) => {
    const r = tests(at(lib), at(file))
    if (r.failed.length > 0 || r.passed.length === 0) fail(`${lib} + ${file}: ${r.failed.join(', ') || '돌아간 테스트가 없다'}`)
  }
  if (p.type === 'card' || p.type === 'quiz') {
    const f = p.type === 'card' ? 'example/main.rs' : 'code/main.rs'
    const want = p.type === 'card' ? p.card.expectedOutput : `${p.quiz.choices[p.quiz.answer]}\n`
    wantQuiet(f, 'bin')
    const got = program(at(f))
    if (got !== want) fail(`출력이 다르다: ${JSON.stringify(got)}`)
  } else if (p.type === 'review') {
    for (const f of ['code/lib.rs', 'fixed/lib.rs']) {
      wantQuiet(f, 'lib')
      wantAllPass(f, 'tests/visible.rs')
    }
    wantAllPass('fixed/lib.rs', 'hidden/hidden.rs')
    const failed = tests(at('code/lib.rs'), at('hidden/hidden.rs')).failed.sort()
    const named = p.review.issues.flatMap((i: { hiddenTests?: string[] }) => i.hiddenTests ?? []).sort()
    if (failed.length === 0 || String(failed) !== String(named)) fail(`숨은 테스트: 떨어진 것 [${failed}], 적힌 것 [${named}]`)
    const lines = readFileSync(at('code/lib.rs'), 'utf8').split('\n').length - 1
    for (const i of p.review.issues) {
      if ([...i.lines, ...(i.alsoLines ?? []).map((a: { line: number }) => a.line)].some((n: number) => n < 1 || n > lines)) fail('줄이 파일 밖이다')
      if (!i.example) continue
      const said = (lib: string) => [...tests(at(lib), at(`examples/${i.example.file}`)).stdout.matchAll(/^(?:test \w+ \.\.\. )?> (.*)$/gm)].map((m) => m[1])
      const want = i.example.steps.map((s: { out: string }) => s.out)
      if (String(said('code/lib.rs')) !== String(want)) fail(`예시: ${JSON.stringify(said('code/lib.rs'))}`)
      if (String(said('fixed/lib.rs')) === String(want)) fail('예시가 고친 코드에서도 똑같다')
    }
  } else if (p.type === 'brief' && existsSync(at('fixed'))) {
    wantQuiet('fixed/lib.rs', 'lib')
    for (const t of ['tests/visible.rs', 'hidden/hidden.rs']) wantAllPass('fixed/lib.rs', t)
    for (const n of readdirSync(at('wrong'))) {
      const f = `wrong/${n}/lib.rs`
      wantQuiet(f, 'lib')
      wantAllPass(f, 'tests/visible.rs')
      if (tests(at(f), at('hidden/hidden.rs')).failed.length === 0) fail(`${f}: 숨은 테스트를 통과한다`)
    }
  }
  console.log(`${errors.length === before ? 'PASS' : 'FAIL'} ${id}`)
}
rmSync(out, { recursive: true })
for (const e of errors) console.error(e)
process.exitCode = errors.length > 0 ? 1 : 0
