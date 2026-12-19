'use server'

import { getLocale } from 'next-intl/server'
import { getUser } from '@/auth/server'
import { gradingDeps } from '@/grading/server'
import type { Locale } from '@/i18n/locale'
import { getBriefGrader } from './grader'
import { gradeBriefForUser } from './service'
import type { BriefGradeResult } from './types'

// 입력은 클라이언트가 보낸 것이라 믿지 않는다 (gradeBriefForUser가 검증한다).
// 로그인이 풀렸으면 throw 대신 값으로 알린다: 운영 빌드는 서버 액션 오류 메시지를 가린다.
export async function gradeBrief(language: string, input: unknown): Promise<BriefGradeResult | { error: 'E_UNAUTHORIZED' }> {
  const user = await getUser()
  if (!user) return { error: 'E_UNAUTHORIZED' }
  const deps = { ...gradingDeps(language), grader: getBriefGrader() }
  return gradeBriefForUser(deps, user.id, input, (await getLocale()) as Locale)
}
