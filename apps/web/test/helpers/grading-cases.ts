// 채점 사례를 사이트와 같은 흐름(실제 콘텐츠, 메모리 DB)으로 돌린다. 실제 모델과 저장한 응답이 같이 쓴다.
// 기대 판정은 모델을 부르기 전에 적었다. "새 답: 달리기"의 23줄만 부른 뒤에 바로잡았다 (복사본을 정렬해 그대로 담으니 틀린 지시가 맞다).
import { readFileSync } from 'node:fs'
import type { BriefConditionVerdict, BriefGrader } from '@/brief/ai'
import { gradeBriefForUser } from '@/brief/service'
import type { BriefVerdict } from '@/brief/types'
import { buildContentBundle } from '@/content/build'
import { user } from '@/db/auth-schema'
import type { Locale } from '@/i18n/locale'
import type { AiMarkVerdict, AiVerdict, ReviewGrader } from '@/review/ai'
import { gradeReviewForUser } from '@/review/service'
import { testDb } from './db.ts'

// file: 짚은 파일. 파일이 여럿인 변경 리뷰에만 적는다(없으면 main).
// half: 증상이나 한 경우만 막거나 다른 요구를 깨는 고침. 문제마다 있는지 half-fixes.test.ts가 본다.
export type GradingCase =
  | { name: string; problem: string; half?: true; locale?: Locale; marks: { file?: string; line: number; reason: string; expect: AiVerdict }[] }
  | { name: string; problem: string; half?: true; locale?: Locale; lines: string[]; expect: BriefVerdict[] }
// got: 채점기가 낸 판정. 같은 곳을 두 번 짚은 표시를 합치기(service.ts) 전이다. fallback이면 빈 목록.
export type GradingResult = { name: string; fallback: string | null; got: (AiMarkVerdict | BriefConditionVerdict)[] }

export const gradingCases = (JSON.parse(readFileSync('test/fixtures/grading-cases.json', 'utf8')) as { cases: GradingCase[] }).cases
// TypeScript 사례. API로 돌린 적이 없어 저장한 응답이 없다. 2026-12-23에 앱이 보내는 글을 그대로 Haiku 서브에이전트에 주고 확인했다.
export const typescriptCases = (JSON.parse(readFileSync('test/fixtures/grading-cases-typescript.json', 'utf8')) as { cases: GradingCase[] }).cases
// Python 사례도 같은 방법으로 2026-12-24에 확인했다.
export const pythonCases = (JSON.parse(readFileSync('test/fixtures/grading-cases-python.json', 'utf8')) as { cases: GradingCase[] }).cases
// Rust 사례는 기대값만 적었다. 채점 지시문에 Rust 낱말이 없어 모델로 확인하지 않았다.
export const rustCases = (JSON.parse(readFileSync('test/fixtures/grading-cases-rust.json', 'utf8')) as { cases: GradingCase[] }).cases
export const wanted = (c: GradingCase): string[] => ('lines' in c ? c.expect : c.marks.map((m) => m.expect))

export const MAIN = { go: 'main.go', typescript: 'main.ts', python: 'main.py' }

export async function caseRunner(language: keyof typeof MAIN = 'go'): Promise<(c: GradingCase, graders: { review: ReviewGrader; brief: BriefGrader }) => Promise<GradingResult>> {
  const content = await buildContentBundle(`../../content/${language}`, { includeCandidates: true })
  const db = await testDb()
  const deps = { language, content, db, limit: 1000, now: () => new Date() }
  let users = 0
  return async (c, graders) => {
    const uid = `u${users++}`
    await db.insert(user).values({ id: uid, name: 'A', email: `${uid}@example.test` })
    const locale = c.locale ?? 'ko'
    let got: GradingResult['got'] = []
    if ('lines' in c) {
      const grader: BriefGrader = async (req) => (got = await graders.brief(req)) as BriefConditionVerdict[]
      const r = await gradeBriefForUser({ ...deps, grader }, uid, { problemId: c.problem, lines: c.lines }, locale)
      return { name: c.name, fallback: r.fallback, got }
    }
    const grader: ReviewGrader = async (req) => (got = await graders.review(req)) as AiMarkVerdict[]
    const marks = c.marks.map((m) => ({ file: m.file ?? MAIN[language], line: m.line, reason: m.reason }))
    const r = await gradeReviewForUser({ ...deps, grader }, uid, { problemId: c.problem, marks }, locale)
    return { name: c.name, fallback: r.fallback ?? null, got }
  }
}
