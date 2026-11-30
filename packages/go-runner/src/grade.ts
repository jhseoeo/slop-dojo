import { findTestNames, parseTestOutput } from './testmain'
import type { ExecResult, SourceFile, TestCaseResult } from './types'

// 테스트 실행 결과 채점. 오답은 절대 통과로 채점하지 않는다:
// 결과 줄이 없는 테스트(init panic 등)는 실패, 건너뛴(SKIP) 테스트도 통과가 아니다, 종료 코드·시간 초과·잘림도 모두 따진다.
// Go는 panic 메시지를 stderr에 쓰므로 stdout+stderr를 같이 읽는다.
export function gradeTests(exec: ExecResult, testFiles: SourceFile[]): { tests: TestCaseResult[]; allPassed: boolean } {
  const expected = testFiles.flatMap((f) => findTestNames(f.content))
  const tests = parseTestOutput(exec.stdout + exec.stderr, expected)
  const allPassed =
    tests.length > 0 && tests.every((t) => t.passed && !t.skipped) && exec.exitCode === 0 && !exec.timedOut && !exec.truncated
  return { tests, allPassed }
}
