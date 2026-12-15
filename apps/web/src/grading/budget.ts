// AI 채점 한 번의 하루 한도 흐름 (설계 5.2): 몫을 잡고 → 채점 → 비용 없이 실패하면 몫을 돌려준다.
// 한도를 넘었거나 실패하면 fallback으로 알리고, 부르는 쪽이 대체 채점으로 답한다.
import type { Db } from '../db/client.ts'
import { BilledGraderError } from './common.ts'
import { refundGrading, reserveGrading, utcDay } from './usage.ts'

export type GradingFallback = 'limit' | 'error'

export async function withGradingBudget<T>(
  budget: { db: Db; userId: string; now: Date; limit: number },
  what: string,
  grade: () => Promise<T>,
): Promise<{ graded: T } | { fallback: GradingFallback }> {
  const { db, userId, now, limit } = budget
  const day = utcDay(now)
  if (!(await reserveGrading(db, userId, day, limit))) return { fallback: 'limit' }
  try {
    return { graded: await grade() }
  } catch (e) {
    console.error(`AI ${what} grading failed, falling back`, e)
    if (!(e instanceof BilledGraderError)) await refundGrading(db, userId, day)
    return { fallback: 'error' }
  }
}
