import type { Problem } from './schema.ts'

// 파일 여럿을 건드린 변경 리뷰 (SCHEMA.md ReviewSpec의 change). 레슨에 넣지 않고 오늘 복습에만 낸다. 고르는 때는 mastery/schedule.ts의 pickChange.
export const isChange = (p: Problem): boolean => p.type === 'review' && p.review.change === true
