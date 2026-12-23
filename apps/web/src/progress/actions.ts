'use server'

import { requireUser } from '@/auth/server'
import { findRound, getContent, getProblem } from '@/content/server'
import { getDb } from '@/db/client'
import { openLanguage, type LanguageId } from '@/languages'
import { recordAndLearn, storedRoundExtras } from '@/mastery/repo'
import type { SkillEvent } from '@/mastery/rules'
import { completeRound, saveStep } from './repo'

function badInput(): Error {
  return new Error('E_BAD_INPUT')
}

// 입력은 클라이언트가 보낸 것이라 믿지 않는다. 열린 언어가 아니면 E_BAD_INPUT.
function languageOf(v: unknown): LanguageId {
  const lang = openLanguage(v)
  if (!lang) throw badInput()
  return lang
}

function stepCount(lang: LanguageId, unitId: unknown, roundId: unknown): number {
  if (typeof unitId !== 'string' || typeof roundId !== 'string') throw badInput()
  const found = findRound(lang, unitId, roundId)
  if (!found) throw badInput()
  const { round } = found
  return 1 + round.practice.length + round.assessment.length
}

// 스케줄러가 덧붙인 복습 단계까지 센다.
async function stepCountWithExtras(userId: string, lang: LanguageId, unitId: string, roundId: string): Promise<number> {
  const base = stepCount(lang, unitId, roundId)
  return base + (await storedRoundExtras(getDb(), userId, lang, getContent(lang), unitId, roundId)).length
}

// 회차의 현재 단계(1부터). 학습 화면이 단계를 옮길 때마다 부른다.
export async function saveStepAction(language: string, unitId: string, roundId: string, step: number): Promise<void> {
  const user = await requireUser()
  const lang = languageOf(language)
  const count = await stepCountWithExtras(user.id, lang, unitId, roundId)
  if (!Number.isInteger(step) || step < 1 || step > count) throw badInput()
  await saveStep(getDb(), user.id, lang, unitId, roundId, step)
}

export async function completeRoundAction(language: string, unitId: string, roundId: string): Promise<void> {
  const user = await requireUser()
  const lang = languageOf(language)
  stepCount(lang, unitId, roundId)
  await completeRound(getDb(), user.id, lang, unitId, roundId)
}

// 퀴즈·쓰기 결과는 브라우저가 채점하므로 클라이언트가 알린다. 리뷰는 서버 채점이 직접 남긴다.
// picked는 출력 예측에서 고른 보기. 끝 화면에서 다시 볼 때 쓴다. 숙련도 변화(SkillEvent)를 돌려준다.
export async function recordAttemptAction(a: { language: string; problemId: string; result: 'correct' | 'wrong'; picked?: number }): Promise<SkillEvent[]> {
  const user = await requireUser()
  const lang = languageOf(a?.language)
  const problem = typeof a.problemId === 'string' ? getProblem(lang, a.problemId) : undefined
  if (!problem || (problem.type !== 'quiz' && problem.type !== 'write')) throw badInput()
  if (a.result !== 'correct' && a.result !== 'wrong') throw badInput()
  const picked = problem.type === 'quiz' ? a.picked : undefined
  if (picked !== undefined && !(Number.isInteger(picked) && picked >= 0 && picked < (problem.type === 'quiz' ? problem.quiz.choices.length : 0))) throw badInput()
  return recordAndLearn(getDb(), user.id, lang, problem, { result: a.result, ...(picked !== undefined && { detail: { picked } }) })
}
