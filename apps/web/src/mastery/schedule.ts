// 간격 반복 스케줄러 (설계 3.3, 3.6). 회차 평가 뒤에 복습할 때가 된 개념·함정의 문제와 처음 보는 함정의 리뷰 문제를
// 덧붙인다. 순수 함수라 같은 입력이면 같은 문제를 고른다.
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import type { Round } from '../content/schema.ts'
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

  // 평가 사이에 끼울 수 있는 문제: quiz·review만 (write는 오래 걸린다), 회차에 없고, 선행 개념을 다 배운 것.
  const usable = Object.values(content.problems).filter(
    (p) => (p.type === 'quiz' || p.type === 'review') && p.prereqs.every((c) => learned.has(c)),
  )
  // 안 푼 문제 먼저, 그다음 마지막 시도가 오래된 순, 같으면 id 순.
  const age = (p: BundledProblem) => lastAttempt.get(p.id)?.getTime() ?? -1
  const best = (pool: BundledProblem[]) =>
    pool.filter((p) => !taken.has(p.id)).sort((a, b) => age(a) - age(b) || a.id.localeCompare(b.id))[0]

  const seen = new Set(skills.filter((s) => s.kind === 'pitfall').map((s) => s.tagId))
  let added = 0 // 이번에 처음 소개한 함정 수
  const take = (p: BundledProblem | undefined) => {
    if (!p) return
    taken.add(p.id)
    picked.push(p.id)
    // 복습으로 고른 문제가 처음 보는 함정을 데려오면 그것도 새 함정 소개로 친다.
    for (const f of p.pitfalls) {
      if (!seen.has(f)) {
        seen.add(f)
        added++
      }
    }
  }

  // 1. 복습할 때가 된 태그, 오래 기다린 것부터.
  const due = skills
    .filter((s) => s.dueAt && s.dueAt <= now)
    .sort((a, b) => a.dueAt!.getTime() - b.dueAt!.getTime() || a.kind.localeCompare(b.kind) || a.tagId.localeCompare(b.tagId))
  for (const s of due) {
    if (picked.length >= MASTERY.maxExtras) break
    take(best(usable.filter((p) => (s.kind === 'concept' ? p.concepts : p.pitfalls).includes(s.tagId))))
  }

  // 2. 처음 보는 함정 (선행 개념을 다 배운 리뷰 문제가 있는 것), 쉬운 것부터.
  const fresh = content.pitfalls
    .map((p, i) => ({ p, i }))
    .filter(({ p }) => !seen.has(p.id))
    .sort((a, b) => a.p.difficulty - b.p.difficulty || a.i - b.i)
  for (const { p } of fresh) {
    if (picked.length >= MASTERY.maxExtras || added >= MASTERY.maxNewPitfalls) break
    if (seen.has(p.id)) continue
    take(best(usable.filter((q) => q.type === 'review' && q.pitfalls.includes(p.id))))
  }
  return picked
}

// 회차 문제들의 선행 개념 중 아직 안 배운 것 (설계 3.6 "먼저 배우면 좋은 것"). href는 그 개념을 다루는 첫 회차.
export function missingPrereqs(content: ContentBundle, round: Round, learned: Set<string>): { conceptId: string; href: string | null }[] {
  const own = new Set(round.concepts)
  const missing = new Set<string>()
  for (const id of roundProblemIds(round)) {
    for (const c of content.problems[id]?.prereqs ?? []) if (!own.has(c) && !learned.has(c)) missing.add(c)
  }
  return [...missing].map((conceptId) => {
    for (const u of content.curriculum.units) {
      const r = u.rounds.find((r) => r.concepts.includes(conceptId))
      if (r) return { conceptId, href: `/learn/${u.id}/${r.id}` }
    }
    return { conceptId, href: null }
  })
}
