'use server'

import { getLocale } from 'next-intl/server'
import { getUser } from '@/auth/server'
import { getContent } from '@/content/server'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { getGrader } from './grader'
import { gradeReviewForUser } from './service'
import type { ReviewGradeResult } from './types'
import { dailyLimit } from './usage'

// 입력은 클라이언트가 보낸 것이라 믿지 않는다 (prepareReview가 검증한다).
// 로그인이 풀렸으면 throw 대신 값으로 알린다: 운영 빌드는 서버 액션 오류 메시지를 가린다.
export async function gradeReview(input: unknown): Promise<ReviewGradeResult | { error: 'E_UNAUTHORIZED' }> {
  const user = await getUser()
  if (!user) return { error: 'E_UNAUTHORIZED' }
  const deps = { content: getContent(), db: getDb(), grader: getGrader(), limit: dailyLimit(), now: () => new Date() }
  return gradeReviewForUser(deps, user.id, input, (await getLocale()) as Locale)
}
