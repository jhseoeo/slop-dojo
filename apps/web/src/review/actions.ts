'use server'

import { getLocale } from 'next-intl/server'
import { getContent } from '@/content/server'
import type { Locale } from '@/i18n/locale'
import { gradeReviewInput } from './grade'
import type { ReviewGradeResult } from './types'

// 입력은 클라이언트가 보낸 것이라 믿지 않는다 (gradeReviewInput이 검증한다).
export async function gradeReview(input: unknown): Promise<ReviewGradeResult> {
  return gradeReviewInput(getContent(), input, (await getLocale()) as Locale)
}
