// Go 테스트 실행 지원: 테스트 이름 찾기, testmain 생성, -test.v 출력 파싱. 브라우저 안전.
import type { TestCaseResult } from './types'

export const TEST_ARGS: readonly string[] = ['-test.v', '-test.count=1']

// go test처럼 학습자 파일과 테스트 파일은 이 import 경로의 패키지로 컴파일하고(패키지 절은 그대로 package main),
// 생성한 testmain이 별도의 main 패키지로 그것을 import한다. 그래서 학습자 코드에 func main이 있어도 된다.
export const LEARNER_PKG = 'learner'

// Go 식별자 문자. go test의 isTest 규칙: 접두사 바로 뒤 글자가 소문자가 아니어야 한다 (접두사만 있어도 된다).
const IDENT_REST = '[\\p{L}\\p{Nd}_]*'
const NOT_LOWER = '(?!\\p{Ll})'

// 지원하는 형태: 한 줄 시그니처 func TestXxx(t *testing.T), testing은 별칭 없이 import.
const TEST_FUNC_RE = new RegExp(
  `^func\\s+(Test${NOT_LOWER}${IDENT_REST})\\s*\\(\\s*(?:[\\p{L}_]${IDENT_REST}\\s+)?\\*\\s*testing\\s*\\.\\s*T\\s*\\)`,
  'gmu',
)
// go test가 돌릴 수 있는 모든 최상위 함수 (Benchmark는 -bench 없이는 돌리지 않으므로 뺀다).
const ANY_TEST_RE = new RegExp(`^func\\s+((?:Test|Example|Fuzz)${NOT_LOWER}${IDENT_REST})\\s*[\\[(]`, 'gmu')

export function findTestNames(source: string): string[] {
  return [...source.matchAll(TEST_FUNC_RE)].map((m) => m[1]!)
}

// go test라면 돌렸을 텐데 우리가 돌리지 못하는 함수 이름 (Example, TestMain(m *testing.M), Fuzz,
// 여러 줄 시그니처, 별칭/점 import한 testing, 타입 매개변수 등). 조용히 건너뛰면 오답이 통과할 수 있으므로 거부한다.
export function findUnsupportedTests(source: string): string[] {
  const ok = new Set(findTestNames(source))
  return [...source.matchAll(ANY_TEST_RE)].map((m) => m[1]!).filter((n) => !ok.has(n))
}

export function generateTestMain(names: string[]): string {
  const tests = names.map((n) => `{Name: "${n}", F: _test.${n}}`).join(', ')
  return `package main

import (
	"testing"

	_test "${LEARNER_PKG}"
)

func main() {
	testing.Main(func(pat, str string) (bool, error) { return true, nil },
		[]testing.InternalTest{${tests}},
		nil, nil)
}
`
}

const RUN_RE = /^=== RUN\s+(\S+)\s*$/
const SWITCH_RE = /^=== (?:CONT|NAME)\s+(\S+)\s*$/
const PAUSE_RE = /^=== PAUSE\b/
const RESULT_RE = /^--- (PASS|FAIL|SKIP): (\S+) \(/

type State = { passed: boolean; skipped: boolean; lines: string[]; done: boolean }

// -test.v 출력을 expected 순서의 결과로 바꾼다. 결과 줄이 없는 테스트(init panic, os.Exit, 앞선 테스트의 panic 등)는
// passed: false. SKIP은 passed: false, skipped: true. expected에 없는 이름은 버린다.
// 최상위 t.Parallel() 테스트는 출력이 섞이므로 테스트마다 상태를 따로 두고, "=== CONT x"/"=== NAME x"가
// 지금 출력의 주인을 바꾼다 (expected에 있는 이름만). 하위 테스트(x/y)는 최상위 부모에 합친다.
export function parseTestOutput(stdout: string, expected: string[]): TestCaseResult[] {
  const want = new Set(expected)
  const states = new Map<string, State>()
  const state = (name: string): State => {
    let st = states.get(name)
    if (!st) {
      st = { passed: false, skipped: false, lines: [], done: false }
      states.set(name, st)
    }
    return st
  }
  const finish = (st: State, verdict: string) => {
    st.passed = verdict === 'PASS'
    st.skipped = verdict === 'SKIP'
    st.done = true
  }
  let curName: string | undefined
  for (const line of stdout.split('\n')) {
    const run = RUN_RE.exec(line)
    if (run) {
      const top = run[1]!.split('/')[0]!
      if (top === run[1] || want.has(top)) {
        curName = top
        state(top)
      }
      continue
    }
    const sw = SWITCH_RE.exec(line)
    if (sw) {
      const top = sw[1]!.split('/')[0]!
      if (want.has(top)) {
        curName = top
        state(top)
      }
      continue
    }
    if (PAUSE_RE.test(line)) continue
    const res = RESULT_RE.exec(line)
    if (res && want.has(res[2]!)) {
      finish(state(res[2]!), res[1]!)
      continue
    }
    if (curName === undefined) continue
    const cur = state(curName)
    if (!cur.done) {
      // 줄바꿈 없이 출력한 뒤에도 결과 줄이 같은 줄에 붙을 수 있으므로 줄 중간에서도 찾는다.
      const m = new RegExp(`--- (PASS|FAIL|SKIP): ${escapeRe(curName)} \\(`).exec(line)
      if (m) {
        const before = line.slice(0, m.index)
        if (before !== '') cur.lines.push(before)
        finish(cur, m[1]!)
        continue
      }
    } else if (line === 'PASS' || line === 'FAIL') {
      continue
    }
    // 결과 줄 뒤(panic 메시지, 스택)도 그 테스트의 출력으로 계속 모은다.
    cur.lines.push(line.startsWith('    ') ? line.slice(4) : line)
  }
  return expected.map((name) => {
    const st = states.get(name)
    if (!st) return { name, passed: false, output: '' }
    const r: TestCaseResult = { name, passed: st.done && st.passed, output: st.lines.join('\n').trimEnd() }
    if (st.done && st.skipped) r.skipped = true
    return r
  })
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
