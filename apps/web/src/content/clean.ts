import type { Problem } from './schema.ts'

// 고칠 것 없는 리뷰 (SCHEMA.md ReviewSpec의 clean). 복습에만 내고 도감 횟수에 넣지 않는다.
export const isClean = (p: Problem): boolean => p.type === 'review' && p.review.clean !== undefined
