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
const RESULT_RE = /^--- (PASS|FAIL|SKIP): (\S+) \(/

export function parseTestOutput(stdout: string): TestCaseResult[] {
  const results: TestCaseResult[] = []
  let cur: { name: string; passed: boolean; lines: string[]; done: boolean } | undefined
  const finish = () => {
    if (cur) results.push({ name: cur.name, passed: cur.passed, output: cur.lines.join('\n').trimEnd() })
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
    if (!cur || cur.done) continue
    if (/^=== (NAME|PAUSE|CONT)\b/.test(line)) continue
    const res = RESULT_RE.exec(line)
    if (res && res[2] === cur.name) {
      cur.passed = res[1] !== 'FAIL'
      cur.done = true
      continue
    }
    cur.lines.push(line.startsWith('    ') ? line.slice(4) : line)
  }
  finish()
  return results
}
