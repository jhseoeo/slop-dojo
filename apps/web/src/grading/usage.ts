// 사용자당 하루 AI 채점 한도 (설계 5.2). 리뷰와 조건 쓰기가 한도를 같이 쓴다. 하루는 UTC 날짜다.
import { and, eq, gt, sql } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { gradingUsage } from '../db/schema.ts'

const DEFAULT_LIMIT = 100

export function dailyLimit(): number {
  const n = Number.parseInt(process.env.PROLANG_DAILY_GRADES ?? '', 10)
  return Number.isNaN(n) ? DEFAULT_LIMIT : n
}

export function utcDay(now: Date): string {
  return now.toISOString().slice(0, 10)
}

// 한 번 쓸 몫을 잡는다. 문장 하나로 올리므로 동시에 여러 번 와도 한도를 넘지 않는다.
export async function reserveGrading(db: Db, userId: string, day: string, limit: number): Promise<boolean> {
  if (limit <= 0) return false
  const rows = await db
    .insert(gradingUsage)
    .values({ userId, day, count: 1 })
    .onConflictDoUpdate({
      target: [gradingUsage.userId, gradingUsage.day],
      set: { count: sql`${gradingUsage.count} + 1` },
      setWhere: sql`${gradingUsage.count} < ${limit}`,
    })
    .returning({ count: gradingUsage.count })
  return rows.length > 0
}

// AI 채점이 실패하면 잡았던 몫을 돌려준다.
export async function refundGrading(db: Db, userId: string, day: string): Promise<void> {
  await db
    .update(gradingUsage)
    .set({ count: sql`${gradingUsage.count} - 1` })
    .where(and(eq(gradingUsage.userId, userId), eq(gradingUsage.day, day), gt(gradingUsage.count, 0)))
}
