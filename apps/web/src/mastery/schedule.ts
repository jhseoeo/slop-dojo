// 간격 반복 스케줄러 (설계 3.3, 3.6). 회차 평가 뒤에 복습할 때가 된 개념·함정의 문제만 덧붙인다 (처음 보는 항목은 소개하지 않는다). 순수 함수라 같은 입력이면 같은 문제를 고른다.
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import { isChange } from '../content/change.ts'
import { isClean } from '../content/clean.ts'
import type { Round } from '../content/schema.ts'
import type { LanguageId } from '../languages.ts'
import { roundPath } from '../paths.ts'
import { MASTERY, type SkillState } from './rules.ts'

const HOUR = 3600_000
const DAY = 24 * HOUR

const roundProblemIds = (r: Round) => [r.card, ...r.practice, ...r.assessment]

type PickInput = { content: ContentBundle; skills: SkillState[]; lastAttempt: Map<string, Date>; learned: Set<string>; now: Date }
// finished: 레슨을 끝낸 개념과 그때. learned에는 지금 레슨의 개념과 레슨 밖에서 맞힌 개념도 들어 있어 따로 받는다.
type ReviewInput = PickInput & { finished: Map<string, Date> }

const hasTag = (p: BundledProblem, s: SkillState) => (s.kind === 'concept' ? p.concepts : p.pitfalls).includes(s.tagId)

// 복습으로 낼 수 있는 문제: quiz·review·brief만 (write는 오래 걸린다), 선행 개념을 다 배운 것.
// 고칠 것 없는 리뷰는 태그를 복습하는 문제가 아니라서 pickClean이, 변경 리뷰는 구조 여럿을 끝낸 뒤에 내서 pickChange가 따로 고른다.
const usableProblems = (content: ContentBundle, learned: Set<string>) =>
  Object.values(content.problems).filter(
    (p) => (p.type === 'quiz' || p.type === 'review' || p.type === 'brief') && !isClean(p) && !isChange(p) && p.prereqs.every((c) => learned.has(c)),
  )

// 최근에 푼 문제가 다시 나올 수 있는 때. 답을 본 지 얼마 안 된 문제는 외워서 맞힐 수 있어서 쉬게 한다. 안 푼 문제는 0.
const readyAt = (p: BundledProblem, lastAttempt: Map<string, Date>) => {
  const last = lastAttempt.get(p.id)
  return last ? last.getTime() + MASTERY.restDays * DAY : 0
}

// 회차 평가 뒤에 덧붙일 복습. 회차에 이미 있는 문제는 뺀다.
export function pickExtras(input: PickInput & { round: Round }): string[] {
  return pickDue(input, new Set(roundProblemIds(input.round)), MASTERY.maxExtras)
}

// 복습만 풀 때의 문제 (트랙 화면의 오늘 복습).
export function pickReview(input: ReviewInput): string[] {
  const picked = pickShort(input)
  const change = picked.length <= MASTERY.changeWith ? pickChange(input) : null
  return change ? [...picked, change] : picked
}

// 다음에 낼 변경 리뷰와 그것이 열리는 때 (설계: 2026-12-24-change-review-design.md 4장). 낼 것이 없으면 null.
// 필요한 레슨을 다 끝내고 하루 가까이 지나야 연다. 방금 배운 구조가 답이라고 짐작하지 못하게 한다. 하나를 푼 뒤에는 간격을 두고, 안 푼 것부터 낸다.
function nextChange({ content, lastAttempt, finished }: ReviewInput): { id: string; at: number } | null {
  const all = Object.values(content.problems).filter(isChange)
  const last = (id: string) => lastAttempt.get(id)?.getTime() ?? -Infinity
  const gap = Math.max(...all.map((p) => last(p.id))) + MASTERY.changeGapDays * DAY
  const open = all.flatMap((p) => {
    if (!p.prereqs.every((c) => finished.has(c))) return []
    const learnt = Math.max(...p.prereqs.map((c) => finished.get(c)!.getTime())) + MASTERY.minGapHours * HOUR
    return [{ id: p.id, at: Math.max(learnt, gap, last(p.id) + MASTERY.changeRepeatDays * DAY) }]
  })
  return open.sort((a, b) => a.at - b.at || last(a.id) - last(b.id) || a.id.localeCompare(b.id))[0] ?? null
}

// 할 복습이 없는 날에도 혼자 나온다. 레슨을 다 끝낸 사람에게는 빈 날이 대부분이다.
function pickChange(input: ReviewInput): string | null {
  const next = nextChange(input)
  return next && next.at <= input.now.getTime() ? next.id : null
}

function pickShort(input: PickInput): string[] {
  const clean = pickClean(input)
  const picked = pickDue(input, new Set(), MASTERY.maxReview - (clean ? 1 : 0))
  if (!clean || picked.length === 0) return picked
  // 자리로 짐작하지 못하게 문제마다 다른 곳에 끼운다.
  const at = [...clean].reduce((n, c) => n + c.charCodeAt(0), 0) % (picked.length + 1)
  return [...picked.slice(0, at), clean, ...picked.slice(at)]
}

// 이번 복습에 끼울 고칠 것 없는 문제. 도감과 복습 날짜에 들어가지 않아 시도한 때만 보고 정한다.
// 레슨 밖의 복습을 풀어 본 다음 날부터, 하나를 푼 뒤에는 간격을 두고, 안 푼 것부터 낸다.
function pickClean({ content, lastAttempt, learned, now }: PickInput): string | null {
  const daysSince = (id: string) => (lastAttempt.has(id) ? (now.getTime() - lastAttempt.get(id)!.getTime()) / DAY : Infinity)
  const all = Object.values(content.problems).filter((p) => isClean(p) && !isChange(p))
  if (all.some((p) => daysSince(p.id) < MASTERY.cleanGapDays)) return null
  const inLessons = new Set(content.curriculum.units.flatMap((u) => u.rounds.flatMap(roundProblemIds)))
  const reviewed = Object.values(content.problems).some(
    (p) => p.type === 'review' && !isClean(p) && !isChange(p) && !inLessons.has(p.id) && lastAttempt.has(p.id) && daysSince(p.id) * 24 >= MASTERY.minGapHours,
  )
  if (!reviewed) return null
  const ready = all.filter((p) => p.prereqs.every((c) => learned.has(c)) && daysSince(p.id) >= MASTERY.cleanRepeatDays)
  return ready.sort((a, b) => daysSince(b.id) - daysSince(a.id) || a.id.localeCompare(b.id))[0]?.id ?? null
}

function pickDue({ content, skills, lastAttempt, learned, now }: PickInput, taken: Set<string>, max: number): string[] {
  const picked: BundledProblem[] = []
  // 쉬는 문제뿐인 태그는 고르지 않고 복습할 때가 된 채로 둔다. 쉬는 날이 끝나면 나온다(nextReviewAt이 그때를 알린다).
  const usable = usableProblems(content, learned).filter((p) => readyAt(p, lastAttempt) <= now.getTime())
  // 이 태그로 아직 세지 않은 문제 먼저(이미 센 문제는 맞혀도 숙달에 보태지 않는다), 그 안에서 안 푼 문제,
  // 마지막 시도가 오래된 순, 그 태그를 주로 다루는 문제(id의 주제가 태그와 같다), 밑구조를 적게 섞은 순(하나짜리를
  // 먼저 풀고 섞은 문제로 간다), 조건 쓰기는 두 문제를 센 다음 차례, 같으면 id 순. 나중 레슨의 섞은 문제가 앞 레슨의
  // 문제를 미루지 않는다.
  const age = (p: BundledProblem) => lastAttempt.get(p.id)?.getTime() ?? -1
  const other = (p: BundledProblem, tag: string) => Number(p.id.split('.')[1] !== tag)
  // 조건 쓰기는 코드 없이 떠올려야 해서, 레슨과 복습에서 한 번씩 맞힌 뒤에 낸다. 그때부터는 남은 리뷰보다 먼저 낸다.
  const briefTurn = (p: BundledProblem, counted: string[]) => (p.type !== 'brief' ? 0 : counted.length < 2 ? 1 : -1)
  const best = (pool: BundledProblem[], { tagId, problems: counted }: SkillState) =>
    pool.filter((p) => !taken.has(p.id)).sort((a, b) => Number(counted.includes(a.id)) - Number(counted.includes(b.id)) || age(a) - age(b) || other(a, tagId) - other(b, tagId) || a.pitfalls.length - b.pitfalls.length || briefTurn(a, counted) - briefTurn(b, counted) || a.id.localeCompare(b.id))[0]

  // 복습할 때가 된 태그, 오래 기다린 것부터.
  const due = skills
    .filter((s) => s.dueAt && s.dueAt <= now)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime() || a.kind.localeCompare(b.kind) || a.tagId.localeCompare(b.tagId))
  for (const s of due) {
    if (picked.length >= max) break
    const p = best(usable.filter((p) => hasTag(p, s)), s)
    // 이미 고른 문제가 이 태그도 다루면 하나로 같이 복습한다. 그 문제는 이미 셌는데 아직 안 센 문제가 남았으면 그것도 낸다.
    const covering = picked.filter((q) => hasTag(q, s))
    if (covering.some((q) => !s.problems.includes(q.id)) || (covering.length > 0 && (!p || s.problems.includes(p.id)))) continue
    if (p) {
      taken.add(p.id)
      picked.push(p)
    }
  }
  return picked.map((p) => p.id)
}

// 다음 복습이 열리는 시각: 태그마다 복습할 때가 되고 쉬지 않는 문제가 하나라도 있는 때. 낼 문제가 없는 태그는 치지 않는다.
// 변경 리뷰가 열리는 때도 넣는다. 잡힌 복습이 없으면 null.
export function nextReviewAt(input: ReviewInput): Date | null {
  const { content, skills, lastAttempt, learned, now } = input
  const usable = usableProblems(content, learned)
  const opens = skills.flatMap((s) => {
    const ready = usable.filter((p) => hasTag(p, s)).map((p) => readyAt(p, lastAttempt))
    return s.dueAt && ready.length > 0 ? [Math.max(s.dueAt.getTime(), Math.min(...ready))] : []
  })
  const change = nextChange(input)
  if (change) opens.push(change.at)
  const later = opens.filter((t) => t > now.getTime())
  return later.length > 0 ? new Date(Math.min(...later)) : null
}

// 회차 문제들의 선행 개념 중 아직 안 배운 것 (설계 3.6 "먼저 배우면 좋은 것"). href는 그 개념을 다루는 첫 회차.
export function missingPrereqs(
  language: LanguageId,
  content: ContentBundle,
  round: Round,
  learned: Set<string>,
): { conceptId: string; href: string | null }[] {
  const own = new Set(round.concepts)
  const missing = new Set<string>()
  for (const id of roundProblemIds(round)) {
    for (const c of content.problems[id]?.prereqs ?? []) if (!own.has(c) && !learned.has(c)) missing.add(c)
  }
  return [...missing].map((conceptId) => {
    for (const u of content.curriculum.units) {
      const r = u.rounds.find((r) => r.concepts.includes(conceptId))
      if (r) return { conceptId, href: roundPath(language, u.id, r.id) }
    }
    return { conceptId, href: null }
  })
}
