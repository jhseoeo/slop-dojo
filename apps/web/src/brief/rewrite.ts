// 채점받은 조건을 그 자리에서 고쳐 다시 내는 규칙. 화면(BriefStep)이 쓰는 순수 함수다.
import type { BriefMark, BriefVerdict } from './types.ts'

// 정답 키의 조건 하나에 대한 마지막 채점. box: 그 조건을 다룬 입력 칸(0부터), said: 그때 쓴 글.
export type BriefWork = { verdict: BriefVerdict; box: number | null; said: string; feedback: string }

// 줄은 모두 다시 채점하지만, 앞에서 맞은 조건은 맞은 채로 둔다 (다시 채점하다 판정이 흔들려도 뺏지 않는다).
// boxes: 보낸 줄이 있던 칸 (빈 칸은 보내지 않는다).
export function applyConditions(prev: BriefWork[] | null, conditions: BriefMark[], boxes: number[], lines: string[]): BriefWork[] {
  return conditions.map((c, k) => {
    const before = prev?.[k]
    if (before?.verdict === 'covered') return before
    const box = c.line === null ? null : (boxes[c.line - 1] ?? null)
    return { verdict: c.verdict, box, said: box === null ? '' : lines[box]!.trim(), feedback: c.feedback }
  })
}

// 칸 하나의 상태. 거의인 조건이 하나라도 걸려 있으면 고쳐 쓸 칸이다. none은 어느 조건에도 안 맞은 칸.
export function boxVerdict(work: BriefWork[], box: number): 'covered' | 'partial' | 'none' {
  const here = work.filter((w) => w.box === box)
  if (here.length === 0) return 'none'
  return here.some((w) => w.verdict === 'partial') ? 'partial' : 'covered'
}
