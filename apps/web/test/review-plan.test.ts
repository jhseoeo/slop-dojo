// 실제 콘텐츠로 레슨을 끝내고 날마다 복습하는 사람을 흉내 낸다. 여러 밑구조를 한꺼번에 가진 문제도 순서와 도감 횟수가 맞는지 본다.
import { beforeAll, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { applyOutcome, MASTERY, outcomesFor, type SkillState } from '@/mastery/rules'
import { pickReview } from '@/mastery/schedule'
import type { AttemptResult } from '@/progress/repo'

let content: ContentBundle
beforeAll(async () => {
  content = await buildContentBundle('../../content/go', { includeCandidates: true })
})

const T0 = new Date('2026-12-22T00:00:00Z')
const day = (d: number) => new Date(T0.getTime() + d * 86_400_000)

// answer: 문제에서 잡은 것. 리뷰와 조건 쓰기는 항목마다 결과를 낸다. first는 그 문제를 처음 푸는지.
type Answer = (pitfall: string, problemId: string, first: boolean) => AttemptResult
function learner(answer: Answer) {
  const skills = new Map<string, SkillState>()
  const last = new Map<string, Date>()
  const solve = (id: string, now: Date) => {
    const p = content.problems[id]!
    const keys = p.type === 'review' ? p.review.issues.map((i) => i.pitfall) : p.type === 'brief' ? p.brief.conditions.map((c) => c.pitfall) : []
    const results = keys.map((k) => answer(k, id, !last.has(id)))
    const all: AttemptResult = results.every((r) => r === 'correct') ? 'correct' : results.some((r) => r === 'correct') ? 'partial' : 'wrong'
    for (const o of outcomesFor(p, all, keys.length > 0 ? results : undefined)) {
      const key = `${o.kind}:${o.tagId}`
      skills.set(key, applyOutcome(skills.get(key), o, id, now).next)
    }
    last.set(id, now)
  }
  const rounds = content.curriculum.units.flatMap((u) => u.rounds)
  const learned = new Set(rounds.flatMap((r) => r.concepts))
  for (const r of rounds) for (const id of [...r.practice, ...r.assessment]) solve(id, T0)
  const log: { day: number; ids: string[] }[] = []
  let today = 1
  return {
    skills,
    log,
    // days일째까지 날마다 복습한다.
    review(days: number) {
      for (; today <= days; today++) {
        const d = today
        // 하루보다 조금 늦게 온다. 간격이 딱 맞지 않아도 같아야 한다.
        const now = new Date(day(d).getTime() + d * 60_000)
        const ids = pickReview({ content, skills: [...skills.values()], lastAttempt: last, learned, now })
        for (const id of ids) solve(id, now)
        if (ids.length > 0) log.push({ day: d, ids })
      }
    },
  }
}

const counts = (l: ReturnType<typeof learner>) => Object.fromEntries(content.pitfalls.map((p) => [p.id, l.skills.get(`pitfall:${p.id}`)?.count ?? 0]))

// 새 문제가 며칠 만에 바닥나면 날마다 오는 사람은 푼 문제만 되풀이한다.
test('new reviews last past the first week of daily review', () => {
  const l = learner(() => 'correct')
  l.review(14)
  const seen = new Set(content.curriculum.units.flatMap((u) => u.rounds.flatMap((r) => [...r.practice, ...r.assessment])))
  const newDays = l.log.filter(({ ids }) => ids.map((id) => !seen.has(id) && seen.add(id)).some(Boolean)).map((x) => x.day)
  expect(newDays.at(-1)).toBeGreaterThan(7)
})

test('a learner who gets everything right masters every dex card', () => {
  const l = learner(() => 'correct')
  l.review(14)
  expect(Object.entries(counts(l)).filter(([, n]) => n < MASTERY.needed)).toEqual([])
})

test('every review kept out of the lessons comes up, plain ones before mixed ones', () => {
  const l = learner(() => 'correct')
  l.review(14)
  const inLessons = new Set(content.curriculum.units.flatMap((u) => u.rounds.flatMap((r) => [...r.practice, ...r.assessment])))
  const kept = Object.values(content.problems).filter((p) => p.type === 'review' && !inLessons.has(p.id)).map((p) => p.id)
  const firstDay = (id: string) => l.log.find((x) => x.ids.includes(id))?.day
  expect(kept.filter((id) => firstDay(id) === undefined)).toEqual([])
  expect(firstDay('review.zero-value.003')).toBe(1)
  expect(firstDay('review.zero-value.004')).toBeGreaterThan(1)
  expect(firstDay('review.error-wrap.004')).toBeGreaterThan(firstDay('review.error-wrap.003')!)
  expect(firstDay('review.error-wrap.005')).toBeGreaterThan(firstDay('review.error-wrap.004')!)
})

// 섞은 문제에서 하나만 놓치면 놓친 것만 다시 나오고, 잡은 것은 그대로 센다.
test('missing one spot in a mixed review only holds back that card', () => {
  const l = learner((pitfall, id, first) => (id === 'review.error-wrap.004' && pitfall === 'slices-pkg' && first ? 'wrong' : 'correct'))
  l.review(2)
  expect(l.skills.get('pitfall:error-wrap')!.problems).toContain('review.error-wrap.004')
  expect(l.skills.get('pitfall:slices-pkg')!.problems).toEqual(['review.slice-window.003'])
  l.review(14)
  expect(counts(l)['slices-pkg']).toBeGreaterThanOrEqual(MASTERY.needed)
})
