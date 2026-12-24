// 실제 콘텐츠로 레슨을 끝내고 날마다 복습하는 사람을 흉내 낸다. 여러 밑구조를 한꺼번에 가진 문제도 순서와 도감 횟수가 맞는지 본다.
import { beforeAll, expect, test } from 'vitest'
import { buildContentBundle, type ContentBundle } from '@/content/build'
import { isChange } from '@/content/change'
import { isClean } from '@/content/clean'
import { applyOutcome, MASTERY, outcomesFor, type SkillState } from '@/mastery/rules'
import { nextReviewAt, pickReview } from '@/mastery/schedule'
import type { AttemptResult } from '@/progress/repo'

let content: ContentBundle
beforeAll(async () => {
  content = await buildContentBundle('../../content/go', { includeCandidates: true })
})

const T0 = new Date('2026-12-22T00:00:00Z')
const day = (d: number) => new Date(T0.getTime() + d * 86_400_000)

// answer: 문제에서 잡은 것. 리뷰와 조건 쓰기는 항목마다 결과를 낸다. first는 그 문제를 처음 푸는지.
type Answer = (pitfall: string, problemId: string, first: boolean) => AttemptResult
function learner(answer: Answer, bundle = content) {
  const content = bundle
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
  const finished = new Map(rounds.flatMap((r, i) => r.concepts.map((c) => [c, new Date(T0.getTime() + i * 10 * 60_000)] as const)))
  // 레슨은 차례로 푼다. 같은 때로 두면 복습 순서가 태그 이름순이 되어 실제와 다르다.
  rounds.forEach((r, i) => [...r.practice, ...r.assessment].forEach((id) => solve(id, new Date(T0.getTime() + i * 10 * 60_000))))
  const log: { day: number; ids: string[] }[] = []
  const empty: { day: number; next: Date | null; opens: boolean }[] = []
  let today = 1
  return {
    skills,
    log,
    empty,
    // days일째까지 날마다 복습한다.
    review(days: number) {
      for (; today <= days; today++) {
        const d = today
        // 하루보다 조금 늦게 온다. 간격이 딱 맞지 않아도 같아야 한다.
        const now = new Date(day(d).getTime() + 3_600_000 + d * 60_000)
        const input = { content, skills: [...skills.values()], lastAttempt: last, learned, finished, now }
        const ids = pickReview(input)
        if (ids.length === 0) {
          const next = nextReviewAt(input)
          empty.push({ day: d, next, opens: next !== null && pickReview({ ...input, now: next }).length > 0 })
        }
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

// 고칠 것 없는 문제는 첫날에 나오지 않고, 하루에 하나씩, 일주일 넘게 떨어져서 나온다. 숙련도에는 남지 않는다.
test('clean reviews come up apart from each other and leave no trace in skills', () => {
  const clean = Object.values(content.problems).filter(isClean).map((p) => p.id)
  for (const answer of [(() => 'correct') as Answer, ((_p, _id, first) => (first ? 'wrong' : 'correct')) as Answer]) {
    const l = learner(answer)
    l.review(30)
    const days = l.log.flatMap(({ day, ids }) => ids.filter((id) => clean.includes(id)).map((id) => ({ day, id })))
    expect(days.map((d) => d.id).sort()).toEqual([...clean].sort())
    expect(days[0]!.day).toBeGreaterThan(1)
    expect(days[1]!.day - days[0]!.day).toBeGreaterThanOrEqual(7)
    expect([...l.skills.values()].flatMap((s) => s.problems).filter((id) => clean.includes(id))).toEqual([])
    expect(l.log.every(({ ids }) => ids.length <= MASTERY.maxReview)).toBe(true)
  }
})

// 변경 리뷰에서 맞힌 구조는 그 구조의 다음 복습도 뒤로 민다. 그래서 한 달 안에 다 나오는지는 변경 리뷰를 빼고 보고,
// 넣었을 때는 밀려도 한 달 반 안에 나오는지 본다.
test('every review kept out of the lessons comes up, plain ones before mixed ones', () => {
  const inLessons = new Set(content.curriculum.units.flatMap((u) => u.rounds.flatMap((r) => [...r.practice, ...r.assessment])))
  const missing = (bundle: ContentBundle, days: number) => {
    const l = learner(() => 'correct', bundle)
    l.review(days)
    const kept = Object.values(bundle.problems).filter((p) => p.type === 'review' && !inLessons.has(p.id)).map((p) => p.id)
    return kept.filter((id) => !l.log.some((x) => x.ids.includes(id)))
  }
  const short = { ...content, problems: Object.fromEntries(Object.entries(content.problems).filter(([, p]) => !isChange(p))) }
  expect(missing(short, 30)).toEqual([])
  expect(missing(content, 45)).toEqual([])
  const l = learner(() => 'correct')
  l.review(45)
  const firstDay = (id: string) => l.log.find((x) => x.ids.includes(id))?.day
  expect(firstDay('review.zero-value.003')).toBe(1)
  expect(firstDay('review.zero-value.004')).toBeGreaterThan(1)
  expect(firstDay('review.error-wrap.004')).toBeGreaterThan(firstDay('review.error-wrap.003')!)
  expect(firstDay('review.error-wrap.005')).toBeGreaterThan(firstDay('review.error-wrap.004')!)
})

// 레슨에 없는 조건 쓰기는 두 주 안에 새 문제로 나오고, 맞혔으면 한 달 안에 되풀이하지 않는다. 그 밑구조의 단순한 리뷰가 먼저다.
test('briefs kept out of the lessons come up within two weeks, once', () => {
  const inLessons = new Set(content.curriculum.units.flatMap((u) => u.rounds.flatMap((r) => r.assessment)))
  const kept = Object.values(content.problems).filter((p) => p.type === 'brief' && !inLessons.has(p.id)).map((p) => p.id)
  expect(kept.length).toBeGreaterThan(0)
  const l = learner(() => 'correct')
  l.review(30)
  const days = (id: string) => l.log.filter((x) => x.ids.includes(id)).map((x) => x.day)
  expect(kept.filter((id) => days(id).length !== 1 || days(id)[0]! > 14)).toEqual([])
  expect(kept.filter((id) => days(id)[0]! <= days(id.replace('brief', 'review').replace('001', '003'))[0]!)).toEqual([])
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

// 새 레슨의 복습이 앞 레슨에 남겨 둔 복습을 미루면 안 된다. 하루에 5개까지라 하루는 밀릴 수 있다.
// 그 레슨을 더하기 전과 후를 비교하므로 뒤에 온 단원은 둘 다에서 뺀다. 고칠 것 없는 문제는 일주일에 하나만 나와서
// 하나가 늘면 나머지가 그만큼 밀린다. 그 간격은 위의 clean 테스트가 본다.
test.each([
  ['order', 'review.defer-timing.003', 'review.defer-timing.004'],
  ['together', 'review.finish-order.003', 'review.finish-order.004'],
])('the %s lesson does not push back reviews kept from earlier lessons', (unit, plain, mixed) => {
  const inLessons = new Set(content.curriculum.units.flatMap((u) => u.rounds.flatMap((r) => [...r.practice, ...r.assessment])))
  const kept = Object.values(content.problems).filter((p) => p.type === 'review' && !isClean(p) && !inLessons.has(p.id)).map((p) => p.id)
  const at = content.curriculum.units.findIndex((u) => u.id === unit)
  const upTo = (n: number) => ({ ...content, curriculum: { units: content.curriculum.units.slice(0, n) } })
  for (const answer of [(() => 'correct') as Answer, ((_p, _id, first) => (first ? 'wrong' : 'correct')) as Answer]) {
    const firstDay = (bundle: ContentBundle) => {
      const l = learner(answer, bundle)
      l.review(14)
      return (id: string) => l.log.find((x) => x.ids.includes(id))?.day ?? Infinity
    }
    const before = firstDay(upTo(at))
    const after = firstDay(upTo(at + 1))
    expect(kept.filter((id) => before(id) < Infinity && after(id) > before(id) + 1)).toEqual([])
    expect(after(plain)).toBeLessThan(after(mixed))
    expect(after(mixed)).toBeLessThanOrEqual(14)
  }
})

// 답을 본 문제가 이튿날 또 나오면 이해했는지 외웠는지 가릴 수 없다. 한 밑구조를 끝까지 틀리는 사람도 같은 문제를 잇달아 받지 않고,
// 그 밑구조는 쉬는 날보다 오래 비지 않는다.
test('a pitfall missed every time keeps coming up, never with a problem still resting', () => {
  for (const { id: missed } of content.pitfalls) {
    const l = learner((pitfall) => (pitfall === missed ? 'wrong' : 'correct'))
    l.review(60)
    const lastDay = new Map<string, number>()
    const tooSoon: string[] = []
    for (const { day, ids } of l.log) {
      for (const id of ids) {
        if (day - (lastDay.get(id) ?? -Infinity) < MASTERY.restDays) tooSoon.push(`${id} on day ${day}`)
        lastDay.set(id, day)
      }
    }
    expect(tooSoon).toEqual([])
    const met = [0, ...l.log.filter(({ ids }) => ids.some((id) => content.problems[id]!.pitfalls.includes(missed))).map((x) => x.day), 60]
    expect(Math.max(...met.slice(1).map((d, i) => d - met[i]!)), missed).toBeLessThanOrEqual(MASTERY.restDays)
  }
})

// 복습이 없는 날에는 다음 복습이 열리는 때를 알려 주고, 그때 열면 문제가 있어야 한다.
test('a day without reviews always names a time at which one opens', () => {
  const pitfalls = content.pitfalls.map((p) => p.id)
  for (const answer of [() => 'correct', () => 'wrong', (p, _id, first) => (first && pitfalls.indexOf(p) % 2 ? 'wrong' : 'correct')] as Answer[]) {
    // 레슨을 다 한 사람과 첫 레슨만 한 사람. 첫 레슨만 하면 낼 문제가 적어 쉬는 날에 걸리기 쉽다.
    for (const units of [content.curriculum.units, [{ ...content.curriculum.units[0]!, rounds: content.curriculum.units[0]!.rounds.slice(0, 1) }]]) {
      const l = learner(answer, { ...content, curriculum: { units } })
      l.review(60)
      expect(l.log.length).toBeGreaterThan(5)
      expect(l.empty.filter((x) => !x.opens)).toEqual([])
    }
  }
})

// 구조를 다 푼 사람은 한 달 가까이 받을 것이 거의 없다. 변경 리뷰는 그 빈 날에 나온다.
test('change reviews come up after the lessons, apart from each other, and are counted per structure', async () => {
  const ts = await buildContentBundle('../../content/typescript', { includeCandidates: true })
  const changes = Object.values(ts.problems).filter(isChange).map((p) => p.id)
  expect(changes.length).toBeGreaterThan(1)
  for (const answer of [(() => 'correct') as Answer, ((_p, _id, first) => (first ? 'wrong' : 'correct')) as Answer]) {
    const l = learner(answer, ts)
    l.review(45)
    const days = l.log.flatMap(({ day, ids }) => ids.filter((id) => changes.includes(id)).map((id) => ({ day, id })))
    expect(new Set(days.map((d) => d.id))).toEqual(new Set(changes))
    expect(days.slice(1).every((d, i) => d.day - days[i]!.day >= MASTERY.changeGapDays)).toBe(true)
    // 그날의 맨 뒤에 하나만, 다른 복습이 둘 이하인 날에 나온다.
    expect(l.log.filter(({ ids }) => ids.some((id) => changes.includes(id)) && (ids.length > MASTERY.changeWith + 1 || ids.slice(0, -1).some((id) => changes.includes(id))))).toEqual([])
    expect(l.empty.filter((x) => !x.opens)).toEqual([])
  }
})
