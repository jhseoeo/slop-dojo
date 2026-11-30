// Go 테스트 실행 지원: 테스트 이름 찾기, zz_testmain.go 생성, -test.v 출력 파싱. 브라우저 안전.
import type { TestCaseResult } from './types'

export const TEST_MAIN_FILE = 'zz_testmain.go'
export const TEST_ARGS: readonly string[] = ['-test.v', '-test.count=1']

const TEST_FUNC_RE = /^func (Test[A-Z0-9_]\w*)\(\w+ \*testing\.T\)/gm

export function findTestNames(source: string): string[] {
  return [...source.matchAll(TEST_FUNC_RE)].map((m) => m[1]!)
}

export function generateTestMain(names: string[]): string {
  const tests = names.map((n) => `{Name: "${n}", F: ${n}}`).join(', ')
  return `package main

import "testing"

func main() {
	testing.Main(func(pat, str string) (bool, error) { return true, nil },
		[]testing.InternalTest{${tests}},
		nil, nil)
}
`
}

const RUN_RE = /^=== RUN\s+(\S+)\s*$/

// -test.v 출력을 expected 순서의 결과로 바꾼다. 결과 줄이 없는 테스트(init panic, os.Exit, 앞선 테스트의 panic 등)는
// passed: false. expected에 없는 이름은 버린다.
export function parseTestOutput(stdout: string, expected: string[]): TestCaseResult[] {
  const found = new Map<string, TestCaseResult>()
  let cur: { name: string; passed: boolean; lines: string[]; done: boolean } | undefined
  const finish = () => {
    if (cur) found.set(cur.name, { name: cur.name, passed: cur.passed, output: cur.lines.join('\n').trimEnd() })
    cur = undefined
  }
  for (const line of stdout.split('\n')) {
    const run = RUN_RE.exec(line)
    if (run) {
      if (run[1]!.includes('/')) continue // 하위 테스트는 부모에 합친다
      finish()
      cur = { name: run[1]!, passed: false, lines: [], done: false }
      continue
    }
    if (!cur) continue
    if (/^=== (NAME|PAUSE|CONT)\b/.test(line)) continue
    if (!cur.done) {
      // 줄바꿈 없이 출력한 뒤에도 결과 줄이 같은 줄에 붙을 수 있으므로 줄 중간에서도 찾는다.
      const m = new RegExp(`--- (PASS|FAIL|SKIP): ${escapeRe(cur.name)} \\(`).exec(line)
      if (m) {
        const before = line.slice(0, m.index)
        if (before !== '') cur.lines.push(before)
        cur.passed = m[1] !== 'FAIL'
        cur.done = true
        continue
      }
    } else if (line === 'PASS' || line === 'FAIL') {
      continue
    }
    // 결과 줄 뒤(panic 메시지, 스택)도 그 테스트의 출력으로 계속 모은다.
    cur.lines.push(line.startsWith('    ') ? line.slice(4) : line)
  }
  finish()
  return expected.map((name) => found.get(name) ?? { name, passed: false, output: '' })
}

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
