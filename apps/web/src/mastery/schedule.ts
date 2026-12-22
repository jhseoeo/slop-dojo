// 간격 반복 스케줄러 (설계 3.3, 3.6). 회차 평가 뒤에 복습할 때가 된 개념·함정의 문제만 덧붙인다 (처음 보는 항목은 소개하지 않는다). 순수 함수라 같은 입력이면 같은 문제를 고른다.
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import type { Round } from '../content/schema.ts'
import type { LanguageId } from '../languages.ts'
import { roundPath } from '../paths.ts'
import { MASTERY, type SkillState } from './rules.ts'

const roundProblemIds = (r: Round) => [r.card, ...r.practice, ...r.assessment]

export function pickExtras(input: {
  content: ContentBundle
  round: Round
  skills: SkillState[]
  lastAttempt: Map<string, Date>
  learned: Set<string>
  now: Date
}): string[] {
  const { content, round, skills, lastAttempt, learned, now } = input
  const taken = new Set(roundProblemIds(round))
  const picked: string[] = []

  // 평가 사이에 끼울 수 있는 문제: quiz·review·brief만 (write는 오래 걸린다), 회차에 없고, 선행 개념을 다 배운 것.
  const usable = Object.values(content.problems).filter(
    (p) => (p.type === 'quiz' || p.type === 'review' || p.type === 'brief') && p.prereqs.every((c) => learned.has(c)),
  )
  // 이 태그로 아직 세지 않은 문제 먼저(이미 센 문제는 맞혀도 숙달에 보태지 않는다), 그 안에서 안 푼 문제,
  // 마지막 시도가 오래된 순, 같으면 id 순.
  const age = (p: BundledProblem) => lastAttempt.get(p.id)?.getTime() ?? -1
  const best = (pool: BundledProblem[], counted: string[]) =>
    pool.filter((p) => !taken.has(p.id)).sort((a, b) => Number(counted.includes(a.id)) - Number(counted.includes(b.id)) || age(a) - age(b) || a.id.localeCompare(b.id))[0]

  // 1. 복습할 때가 된 태그, 오래 기다린 것부터.
  const due = skills
    .filter((s) => s.dueAt && s.dueAt <= now)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime() || a.kind.localeCompare(b.kind) || a.tagId.localeCompare(b.tagId))
  for (const s of due) {
    if (picked.length >= MASTERY.maxExtras) break
    const p = best(usable.filter((p) => (s.kind === 'concept' ? p.concepts : p.pitfalls).includes(s.tagId)), s.problems)
    if (p) {
      taken.add(p.id)
      picked.push(p.id)
    }
  }
  return picked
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
