// 끝 화면의 단계별 결과를 시도 기록에서 되살린다. 새로고침하면 화면이 기억하던 결과가 사라지기 때문이다.
// 화면(RoundSession)도 쓰는 순수 함수라 DB를 부르지 않는다.
import type { AttemptResult } from './repo.ts'

// 시도의 detail 중 다시 읽는 것 (review/service.ts, brief/service.ts, progress/actions.ts가 쓴다). feedback, withheld, picked는 예전 기록에 없다.
// withheld: 정답을 알려 줘서 숨긴 피드백. 답을 연 사람에게만 보낸다.
export type AnswerDetail = {
  retry?: boolean
  revealed?: boolean
  fallback?: string | null
  ungraded?: boolean
  mode?: 'ai' | 'lines' | 'code'
  marks?: { verdict: string; issue?: number | null; file?: string; line?: number; reason?: string; feedback?: string; withheld?: string }[]
  lines?: string[]
  conditions?: { verdict: string; line?: number | null; feedback?: string; withheld?: string }[]
  picked?: number
}

// AI가 채점하지 못한 답은 첫 답으로 치지 않는다. 줄 위치만으로 틀렸다고 알려 준 답은 첫 답이다.
export function isFirstAnswer(d: AnswerDetail | null): boolean {
  return !d?.retry && (d?.revealed || !d?.fallback || (d.marks ?? []).some((m) => m.verdict === 'wrong'))
}

// result: 첫 답. fixed: 첫 답은 아니었지만 다시 써서 다 맞혔다. settled: 첫 답이 정해져서 뒤의 답이 바꾸지 않는다.
// clean: 고칠 것 없는 코드였다. 답을 내면 해설이 바로 열려서 고쳐 맞힐 것이 없다.
export type StepOutcome = { result: AttemptResult; fixed: boolean; settled: boolean; clean?: true }
export type AttemptRow = { problemId: string; type: string; result: AttemptResult; detail: AnswerDetail | null }

// 끝 화면이 결과로 삼는 답. 첫 답이 정해지지 않았으면 다시 쓴 것이 아닌 마지막 답, 채점받지 못한 답뿐이면 그 마지막.
export function firstRow(rows: AttemptRow[]): AttemptRow | undefined {
  const graded = rows.filter((r) => !r.detail?.ungraded)
  return graded.find((r) => isFirstAnswer(r.detail)) ?? graded.filter((r) => !r.detail?.retry).at(-1) ?? graded[0] ?? rows.at(-1)
}

// 한 문제의 시도(오래된 것부터) → 끝 화면의 결과. 채점받은 답이 없으면 null.
// keyCount: 리뷰의 어긋난 곳이나 조건의 수. 다시 낼 때는 못 맞힌 것만 채점하므로 맞힌 것을 모아서 본다.
export function stepOutcome(rows: AttemptRow[], keyCount: number): StepOutcome | null {
  const graded = rows.filter((r) => !r.detail?.ungraded)
  const last = graded.at(-1)
  if (!last) return null
  // 쓰기는 고쳐 가며 채점하는 문제라 한 번 통과하면 통과다.
  if (last.type === 'write') return { result: graded.some((r) => r.result === 'correct') ? 'correct' : last.result, fixed: false, settled: false }
  const first = graded.find((r) => isFirstAnswer(r.detail))
  const pending = graded.filter((r) => !r.detail?.retry).at(-1)
  const { result } = firstRow(graded)!
  const solved = new Set(graded.flatMap((r) => solvedKeys(r.detail)))
  // 출력 예측은 한 번 고르면 답이 보여서, 새로고침하고 다시 골라도 고쳐 맞힌 것으로 치지 않는다.
  const all = keyCount > 0 && solved.size === keyCount
  return { result, fixed: result !== 'correct' && all, settled: first !== undefined || pending === undefined }
}

// 이 답에서 맞힌 어긋난 곳이나 조건의 번호.
export function solvedKeys(d: AnswerDetail | null): number[] {
  return [
    ...(d?.marks ?? []).flatMap((m) => (m.verdict === 'correct' && typeof m.issue === 'number' ? [m.issue] : [])),
    ...(d?.conditions ?? []).flatMap((c, k) => (c.verdict === 'covered' ? [k] : [])),
  ]
}

// 새로고침 전의 결과와 새로고침한 뒤에 다시 낸 답을 합친다. 첫 답은 그대로 두고, 다시 맞히면 fixed다.
export function mergeOutcome(
  before: StepOutcome | undefined,
  live: { result?: AttemptResult; fixed?: boolean; clean?: true } | undefined,
  type: string,
): { result: AttemptResult; fixed: boolean; clean?: true } | null {
  if (!live?.result) return before ?? null
  const now = { result: live.result, fixed: live.fixed ?? false, ...(live.clean && { clean: live.clean }) }
  if (!before) return now
  if (!before.settled) return before.result === 'correct' ? before : now
  if (type === 'quiz' || before.clean) return before
  return { result: before.result, fixed: before.fixed || (before.result !== 'correct' && (now.fixed || now.result === 'correct')) }
}

// "이어서 하기"가 열 단계(1부터). 저장한 단계의 문제에 이미 답했으면 그 뒤로 아직 안 푼 첫 단계로 간다.
// 진도는 번호로 저장하므로 레슨 가운데에 문제가 생기면 한 칸씩 밀리는데, 그때도 푼 문제로 되돌아가지 않는다.
export function resumeStep(ids: string[], step: number, answered: (id: string) => boolean): number {
  const at = Math.min(Math.max(step, 1), ids.length)
  if (!answered(ids[at - 1]!)) return at
  const next = ids.findIndex((id, i) => i >= at && !answered(id))
  return next < 0 ? ids.length : next + 1
}
