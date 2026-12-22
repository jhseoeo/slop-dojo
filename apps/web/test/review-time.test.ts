import { expect, test } from 'vitest'
import { formatReviewTime } from '@/learn/reviewTime'

test('shows the viewer date around midnight, not the UTC date', () => {
  // UTC로는 12월 23일이지만 서울은 자정을 넘긴 24일이다.
  expect(formatReviewTime('2026-12-23T15:10:00Z', 'ko', 'Asia/Seoul')).toBe('12월 24일 (목) 오전 12:10')
  expect(formatReviewTime('2026-12-23T14:50:00Z', 'ko', 'Asia/Seoul')).toBe('12월 23일 (수) 오후 11:50')
  expect(formatReviewTime('2026-12-23T15:10:00Z', 'en', 'America/New_York')).toMatch(/^Wed, December 23 at 10:10\sAM$/)
})

test('rounds up so the review is open at the time shown', () => {
  expect(formatReviewTime('2026-12-23T14:59:01Z', 'ko', 'Asia/Seoul')).toBe('12월 24일 (목) 오전 12:00')
})
