'use server'

import { requireUser } from '@/auth/server'
import { findRound, getContent, getProblem } from '@/content/server'
import { getDb } from '@/db/client'
import { recordAndLearn, storedRoundExtras } from '@/mastery/repo'
import type { SkillEvent } from '@/mastery/rules'
import { completeRound, saveStep } from './repo'

function badInput(): Error {
  return new Error('E_BAD_INPUT')
}

function stepCount(unitId: unknown, roundId: unknown): number {
  if (typeof unitId !== 'string' || typeof roundId !== 'string') throw badInput()
  const found = findRound('go', unitId, roundId)
  if (!found) throw badInput()
  const { round } = found
  return 1 + round.practice.length + round.assessment.length
}

// 스케줄러가 덧붙인 복습 단계까지 센다.
async function stepCountWithExtras(userId: string, unitId: string, roundId: string): Promise<number> {
  const base = stepCount(unitId, roundId)
  return base + (await storedRoundExtras(getDb(), userId, 'go', getContent('go'), unitId, roundId)).length
}

// 회차의 현재 단계(1부터). 학습 화면이 단계를 옮길 때마다 부른다.
export async function saveStepAction(unitId: string, roundId: string, step: number): Promise<void> {
  const user = await requireUser()
  const count = await stepCountWithExtras(user.id, unitId, roundId)
  if (!Number.isInteger(step) || step < 1 || step > count) throw badInput()
  await saveStep(getDb(), user.id, 'go', unitId, roundId, step)
}

export async function completeRoundAction(unitId: string, roundId: string): Promise<void> {
  const user = await requireUser()
  stepCount(unitId, roundId)
  await completeRound(getDb(), user.id, 'go', unitId, roundId)
}

// 퀴즈·쓰기 결과는 브라우저가 채점하므로 클라이언트가 알린다. 리뷰는 서버 채점이 직접 남긴다.
// 숙련도 변화(SkillEvent)를 돌려준다.
export async function recordAttemptAction(a: { problemId: string; result: 'correct' | 'wrong' }): Promise<SkillEvent[]> {
  const user = await requireUser()
  const problem = typeof a?.problemId === 'string' ? getProblem('go', a.problemId) : undefined
  if (!problem || (problem.type !== 'quiz' && problem.type !== 'write')) throw badInput()
  if (a.result !== 'correct' && a.result !== 'wrong') throw badInput()
  return recordAndLearn(getDb(), user.id, 'go', problem, { result: a.result })
}
