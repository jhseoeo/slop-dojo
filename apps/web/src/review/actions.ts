'use server'

import { getLocale } from 'next-intl/server'
import { getUser } from '@/auth/server'
import { gradingDeps } from '@/grading/server'
import type { Locale } from '@/i18n/locale'
import { getGrader } from './grader'
import { gradeReviewForUser, revealReviewForUser } from './service'
import type { OpenedReview, ReviewGradeResult } from './types'

// 입력은 클라이언트가 보낸 것이라 믿지 않는다 (prepareReview가 검증한다).
// 로그인이 풀렸으면 throw 대신 값으로 알린다: 운영 빌드는 서버 액션 오류 메시지를 가린다.
export async function gradeReview(language: string, input: unknown): Promise<ReviewGradeResult | { error: 'E_UNAUTHORIZED' }> {
  const user = await getUser()
  if (!user) return { error: 'E_UNAUTHORIZED' }
  const deps = { ...gradingDeps(language), grader: getGrader() }
  return gradeReviewForUser(deps, user.id, input, (await getLocale()) as Locale)
}

// "답 보기"를 눌렀거나 다 잡았을 때의 정답 키와 숨겨 둔 피드백.
export async function revealReview(language: string, problemId: unknown): Promise<OpenedReview | { error: 'E_UNAUTHORIZED' }> {
  const user = await getUser()
  if (!user) return { error: 'E_UNAUTHORIZED' }
  return revealReviewForUser(gradingDeps(language), user.id, problemId, (await getLocale()) as Locale)
}
