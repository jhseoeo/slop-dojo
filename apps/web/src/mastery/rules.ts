// 숙련도 규칙 (설계 3.5): 개념·함정 하나를 서로 다른 문제에서, 시간 간격을 두고 needed번 맞히면 마스터.
// 순수 함수만 둔다. 저장은 repo.ts.
import type { BundledProblem } from '../content/build.ts'
import { isClean } from '../content/clean.ts'
import type { AttemptResult } from '../progress/repo.ts'

// 설계 10장: 숫자는 만드는 사람이 정한다. 바꿀 곳은 여기 하나.
export const MASTERY = {
  needed: 3, // 마스터에 필요한 횟수
  minGapHours: 20, // 이 시간 안에 또 맞히면 세지 않는다 (하루에 몰아서 마스터 방지)
  intervalsDays: [1, 3, 7, 14, 30], // count번째로 센 뒤 다음 복습까지
  wrongRetryDays: 1, // 틀리면 이 날짜 뒤 복습 (같은 밑구조의 다른 문제로)
  restDays: 3, // 한 번 푼 문제를 복습에 다시 내기까지
  maxExtras: 2, // 회차 평가에 덧붙이는 복습 문제 수
  maxReview: 5, // 복습만 풀 때 한 번에 내는 문제 수
  cleanGapDays: 7, // 고칠 것 없는 문제 사이의 간격
  cleanRepeatDays: 30, // 푼 것을 다시 내기까지
  changeGapDays: 7, // 변경 리뷰 사이의 간격
  changeRepeatDays: 30, // 푼 변경 리뷰를 다시 내기까지
  changeWith: 2, // 그날 다른 복습이 이보다 많으면 변경 리뷰를 내지 않는다 (파일이 여럿이라 오래 걸린다)
} as const

export type SkillKind = 'concept' | 'pitfall'
export type TagOutcome = { kind: SkillKind; tagId: string; result: AttemptResult }
export type SkillState = {
  kind: SkillKind
  tagId: string
  count: number
  problems: string[] // 센 문제 id (같은 문제는 한 번만 센다)
  lastCountedAt: Date | null
  dueAt: Date | null
  firstCaughtAt: Date | null
  masteredAt: Date | null
  updatedAt: Date | null // 세거나 복습 날짜를 다시 정한 때
}
export type SkillEvent = { kind: SkillKind; tagId: string; event: 'first' | 'counted' | 'mastered'; count: number }

const RANK: Record<AttemptResult, number> = { correct: 2, partial: 1, wrong: 0 }
const HOUR = 3600_000
const DAY = 24 * HOUR
const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY)
const intervalDays = (count: number) => MASTERY.intervalsDays[Math.min(count, MASTERY.intervalsDays.length) - 1]!
const longerThan = (days: number) => MASTERY.intervalsDays.find((d) => d > days) ?? MASTERY.intervalsDays.at(-1)!

// 시도 하나를 태그별 결과로 나눈다. 리뷰는 issue별, 조건 쓰기는 조건별 결과(keyResults)로 함정을 나누고
// (같은 함정이 여럿이면 가장 좋은 것), 개념은 전체 결과. 퀴즈·쓰기, 또는 keyResults가 없으면 모든 태그가 전체 결과.
export function outcomesFor(problem: BundledProblem, result: AttemptResult, keyResults?: AttemptResult[]): TagOutcome[] {
  if (isClean(problem)) return [] // 고칠 것 없는 문제는 시도만 남긴다
  const concepts = problem.concepts.map((tagId): TagOutcome => ({ kind: 'concept', tagId, result }))
  const keyPitfalls =
    problem.type === 'review'
      ? problem.review.issues.map((is) => is.pitfall)
      : problem.type === 'brief'
        ? problem.brief.conditions.map((c) => c.pitfall)
        : null
  if (!keyPitfalls || !keyResults) {
    return [...concepts, ...problem.pitfalls.map((tagId): TagOutcome => ({ kind: 'pitfall', tagId, result }))]
  }
  const best = new Map<string, AttemptResult>()
  keyPitfalls.forEach((pitfall, k) => {
    const r = keyResults[k] ?? 'wrong'
    const cur = best.get(pitfall)
    if (cur === undefined || RANK[r] > RANK[cur]) best.set(pitfall, r)
  })
  return [...concepts, ...[...best].map(([tagId, r]): TagOutcome => ({ kind: 'pitfall', tagId, result: r }))]
}

export function applyOutcome(
  prev: SkillState | undefined,
  o: TagOutcome,
  problemId: string,
  now: Date,
): { next: SkillState; changed: boolean; event?: SkillEvent } {
  const base: SkillState = prev ?? {
    kind: o.kind,
    tagId: o.tagId,
    count: 0,
    problems: [],
    lastCountedAt: null,
    dueAt: null,
    firstCaughtAt: null,
    masteredAt: null,
    updatedAt: null,
  }
  const same = { next: base, changed: false }

  const overdue = base.dueAt !== null && base.dueAt <= now
  const retry = addDays(now, MASTERY.wrongRetryDays)
  // 설계 3.7: partial은 마스터에 세지 않는다. 복습으로 푼 것이거나 아직 복습이 잡히지 않은 태그면 내일 다시 낸다.
  if (o.result === 'partial') return overdue || base.dueAt === null ? { next: { ...base, dueAt: retry, updatedAt: now }, changed: true } : same
  if (o.result === 'wrong') {
    // 앞으로 올 복습이 더 이르면 그대로 둔다. 이미 지난 복습은 방금 푼 것이라 내일로 옮긴다.
    return { next: { ...base, dueAt: base.dueAt && !overdue && base.dueAt < retry ? base.dueAt : retry, updatedAt: now }, changed: true }
  }
  if (base.problems.includes(problemId)) {
    // 이미 센 문제는 다시 세지 않는다. 복습할 때가 돼서 또 맞혔으면 다음 복습만 미룬다.
    // count가 그대로라서 간격은 지난번에 날짜를 정한 뒤 지난 날보다 긴 것으로 고른다. count로 고르면 문제가 하나뿐인 태그는
    // 같은 문제가 3일마다 끝없이 나온다. 마지막으로 센 때부터 재면 어제 틀린 태그도 한 달 뒤로 밀린다.
    if (!overdue) return same
    const since = (now.getTime() - (base.updatedAt ?? base.lastCountedAt ?? now).getTime()) / DAY
    return { next: { ...base, dueAt: addDays(now, longerThan(since)), updatedAt: now }, changed: true }
  }
  if (base.lastCountedAt && now.getTime() - base.lastCountedAt.getTime() < MASTERY.minGapHours * HOUR) return same

  const count = base.count + 1
  const next: SkillState = {
    ...base,
    count,
    problems: [...base.problems, problemId],
    lastCountedAt: now,
    dueAt: addDays(now, intervalDays(count)),
    firstCaughtAt: base.firstCaughtAt ?? now,
    masteredAt: base.masteredAt ?? (count >= MASTERY.needed ? now : null),
    updatedAt: now,
  }
  const event: SkillEvent['event'] = count === 1 ? 'first' : !base.masteredAt && next.masteredAt ? 'mastered' : 'counted'
  return { next, changed: true, event: { kind: o.kind, tagId: o.tagId, event, count } }
}
