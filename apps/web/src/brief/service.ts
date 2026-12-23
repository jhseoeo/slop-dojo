// 조건 쓰기 채점 흐름 (설계 구조·지시 4.2, 5): 검증 → 하루 한도 예약 → AI 판정 → 시도 기록. 정답 키는 답에 싣지 않고 revealBriefForUser로만 준다.
// 한도를 넘었거나 AI가 실패하면 채점하지 않는다. 콤보에는 반영하지 않고 시도는 "채점 안 됨"으로 남긴다.
import { z } from 'zod'
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import { graderExplanation, pickText } from '../content/text.ts'
import type { Db } from '../db/client.ts'
import type { LanguageId } from '../languages.ts'
import { withGradingBudget } from '../grading/budget.ts'
import type { Locale } from '../i18n/locale.ts'
import { pitfallCard } from '../learn/lessonCard.ts'
import { learnedFrom } from '../mastery/learned.ts'
import { firstAnswerGiven, getWithheld, isFirstAnswer, recordAndLearn, revealAnswer } from '../mastery/repo.ts'
import type { BriefGrader } from './ai.ts'
import { MAX_LINES, MAX_REASON, summarizeBrief, VERDICT_RESULT, type BriefGradeResult, type BriefKey, type BriefVerdict, type OpenedBrief } from './types.ts'

export type BriefDeps = { language: LanguageId; content: ContentBundle; db: Db; grader: BriefGrader; limit: number; now: () => Date }

export class BriefInputError extends Error {
  constructor() {
    super('E_BAD_INPUT')
  }
}

const InputSchema = z.strictObject({
  problemId: z.string(),
  lines: z.array(z.string().trim().min(1).max(MAX_REASON)).min(1).max(MAX_LINES),
})

type BriefProblem = Extract<BundledProblem, { type: 'brief' }>

function findBrief(content: ContentBundle, problemId: unknown): BriefProblem {
  const problem = typeof problemId === 'string' && Object.hasOwn(content.problems, problemId) ? content.problems[problemId] : undefined
  if (!problem || problem.type !== 'brief') throw new BriefInputError()
  return problem
}

function briefKey(content: ContentBundle, problem: BriefProblem, locale: Locale): BriefKey {
  return problem.brief.conditions.map((c) => {
    const p = content.pitfalls.find((x) => x.id === c.pitfall)
    return { name: p ? pickText(p.name, locale) : c.pitfall, text: pickText(c.text, locale), explanation: pickText(c.explanation, locale) }
  })
}

export async function gradeBriefForUser(deps: BriefDeps, userId: string, input: unknown, locale: Locale): Promise<BriefGradeResult> {
  const { language, content, db, grader, limit, now } = deps
  const parsed = InputSchema.safeParse(input)
  if (!parsed.success) throw new BriefInputError()
  const { problemId, lines } = parsed.data
  const problem = findBrief(content, problemId)
  const conditions = problem.brief.conditions
  const key = briefKey(content, problem, locale)

  const outcome = await withGradingBudget({ db, userId, now: now(), limit }, 'brief', () =>
    grader({
      language,
      request: pickText(problem.brief.request, 'en'),
      conditions: conditions.map((c, k) => ({
        name: key[k]!.name,
        text: pickText(c.text, 'en'),
        explanation: graderExplanation(c),
      })),
      lines,
      locale,
    }),
  )
  const fallback = 'fallback' in outcome ? outcome.fallback : null
  // 키의 조건 순서대로. 채점하지 않았으면 null.
  // 놓친 조건의 피드백은 무엇을 놓쳤는지 알려 주므로 모두 숨긴다. withheld는 시도 기록에만 남긴다.
  const graded =
    'graded' in outcome
      ? conditions.map((_, k) => {
          const v = outcome.graded.find((v) => v.condition === k)
          return v?.verdict === 'missed' ? { ...v, feedback: '', withheld: v.withheld ?? v.feedback } : v
        })
      : null
  const verdicts = graded?.map((v): BriefVerdict => v?.verdict ?? 'missed') ?? null

  const detail = verdicts
    ? { lines, conditions: verdicts.map((verdict, k) => ({ verdict, line: graded![k]?.line ?? null, feedback: graded![k]?.feedback, withheld: graded![k]?.withheld })) }
    : { lines, ungraded: true, fallback }
  const retry = await firstAnswerGiven(db, userId, language, problem.id, now())
  // 채점했으면 조건별 결과로 숙련도를 갱신한다. 대체 채점은 partial이라 세지 않는다(설계 3.7).
  const events = await recordAndLearn(
    db,
    userId,
    language,
    problem,
    verdicts
      ? { result: summarizeBrief(verdicts), keyResults: verdicts.map((v) => VERDICT_RESULT[v]), detail, retry }
      : { result: 'partial', detail, retry },
    now(),
  )

  return {
    conditions:
      verdicts?.map((verdict, k) => ({
        verdict,
        line: graded![k]?.line ?? null,
        feedback: graded![k]?.feedback ?? '',
      })) ?? null,
    fallback,
    retry,
    settled: retry || isFirstAnswer(detail),
    learned: learnedFrom(events, content, locale),
  }
}

// 정답 키와 그때까지 숨긴 피드백. 한 번이라도 답을 낸 문제만 준다.
export async function revealBriefForUser(
  { language, content, db }: Pick<BriefDeps, 'language' | 'content' | 'db'>,
  userId: string,
  problemId: unknown,
  locale: Locale,
): Promise<OpenedBrief> {
  const problem = findBrief(content, problemId)
  if (!(await revealAnswer(db, userId, language, problem.id))) throw new BriefInputError()
  const withheld = (await getWithheld(db, userId, language, problem.id)).flatMap((d) =>
    (d.conditions ?? []).flatMap((c, condition) => (c.withheld ? [{ condition, lines: d.lines ?? [], feedback: c.withheld }] : [])),
  )
  return { key: await openBriefKey(content, problem, locale), withheld }
}

// 답을 연 사람에게 주는 키: 조건과 밑구조를 가르친 설명 카드. 답을 열었는지는 부르는 쪽이 확인한다.
export function openBriefKey(content: ContentBundle, problem: BriefProblem, locale: Locale): Promise<BriefKey> {
  return Promise.all(
    briefKey(content, problem, locale).map(async (c, k) => {
      const card = await pitfallCard(content, problem.brief.conditions[k]!.pitfall, locale)
      return card ? { ...c, card } : c
    }),
  )
}
