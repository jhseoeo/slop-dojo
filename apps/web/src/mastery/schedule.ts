// 간격 반복 스케줄러 (설계 3.3, 3.6). 회차 평가 뒤에 복습할 때가 된 개념·함정의 문제만 덧붙인다 (처음 보는 항목은 소개하지 않는다). 순수 함수라 같은 입력이면 같은 문제를 고른다.
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import type { Round } from '../content/schema.ts'
import type { LanguageId } from '../languages.ts'
import { roundPath } from '../paths.ts'
import { MASTERY, type SkillState } from './rules.ts'

const roundProblemIds = (r: Round) => [r.card, ...r.practice, ...r.assessment]

type PickInput = { content: ContentBundle; skills: SkillState[]; lastAttempt: Map<string, Date>; learned: Set<string>; now: Date }

const hasTag = (p: BundledProblem, s: SkillState) => (s.kind === 'concept' ? p.concepts : p.pitfalls).includes(s.tagId)

// 복습으로 낼 수 있는 문제: quiz·review·brief만 (write는 오래 걸린다), 선행 개념을 다 배운 것.
const usableProblems = (content: ContentBundle, learned: Set<string>) =>
  Object.values(content.problems).filter(
    (p) => (p.type === 'quiz' || p.type === 'review' || p.type === 'brief') && p.prereqs.every((c) => learned.has(c)),
  )

// 회차 평가 뒤에 덧붙일 복습. 회차에 이미 있는 문제는 뺀다.
export function pickExtras(input: PickInput & { round: Round }): string[] {
  return pickDue(input, new Set(roundProblemIds(input.round)), MASTERY.maxExtras)
}

// 복습만 풀 때의 문제 (트랙 화면의 오늘 복습).
export function pickReview(input: PickInput): string[] {
  return pickDue(input, new Set(), MASTERY.maxReview)
}

function pickDue({ content, skills, lastAttempt, learned, now }: PickInput, taken: Set<string>, max: number): string[] {
  const picked: BundledProblem[] = []
  const usable = usableProblems(content, learned)
  // 이 태그로 아직 세지 않은 문제 먼저(이미 센 문제는 맞혀도 숙달에 보태지 않는다), 그 안에서 안 푼 문제,
  // 마지막 시도가 오래된 순, 밑구조를 적게 섞은 순(하나짜리를 먼저 풀고 섞은 문제로 간다), 같으면 id 순.
  const age = (p: BundledProblem) => lastAttempt.get(p.id)?.getTime() ?? -1
  const best = (pool: BundledProblem[], counted: string[]) =>
    pool.filter((p) => !taken.has(p.id)).sort((a, b) => Number(counted.includes(a.id)) - Number(counted.includes(b.id)) || age(a) - age(b) || a.pitfalls.length - b.pitfalls.length || a.id.localeCompare(b.id))[0]

  // 복습할 때가 된 태그, 오래 기다린 것부터.
  const due = skills
    .filter((s) => s.dueAt && s.dueAt <= now)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime() || a.kind.localeCompare(b.kind) || a.tagId.localeCompare(b.tagId))
  for (const s of due) {
    if (picked.length >= max) break
    const p = best(usable.filter((p) => hasTag(p, s)), s.problems)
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

// 다음 복습이 열리는 시각. 낼 문제가 없는 태그는 치지 않는다. 잡힌 복습이 없으면 null.
export function nextReviewAt({ content, skills, learned, now }: Omit<PickInput, 'lastAttempt'>): Date | null {
  const usable = usableProblems(content, learned)
  const later = skills.filter((s) => s.dueAt && s.dueAt > now && usable.some((p) => hasTag(p, s))).map((s) => s.dueAt!.getTime())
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
