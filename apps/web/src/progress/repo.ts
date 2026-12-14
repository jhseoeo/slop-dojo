// 진도와 시도 기록 저장. db를 받아서 테스트가 메모리 DB로 돌린다.
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { attempt, roundProgress } from '../db/schema.ts'

export type AttemptResult = 'correct' | 'partial' | 'wrong'
export type LastPosition = { unitId: string; roundId: string; step: number; completed: boolean }
export type HomeProgress = { last: LastPosition | null; completed: string[] }

export async function saveStep(db: Db, userId: string, unitId: string, roundId: string, step: number, now = new Date()): Promise<void> {
  await db
    .insert(roundProgress)
    .values({ userId, unitId, roundId, step, updatedAt: now })
    .onConflictDoUpdate({ target: [roundProgress.userId, roundProgress.unitId, roundProgress.roundId], set: { step, updatedAt: now } })
}

// 처음 끝낸 시각을 남긴다. 다시 끝내도 바뀌지 않는다.
export async function completeRound(db: Db, userId: string, unitId: string, roundId: string, now = new Date()): Promise<void> {
  await db
    .insert(roundProgress)
    .values({ userId, unitId, roundId, step: 1, completedAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: [roundProgress.userId, roundProgress.unitId, roundProgress.roundId],
      set: { completedAt: sql`coalesce(${roundProgress.completedAt}, ${now.toISOString()}::timestamptz)`, updatedAt: now },
    })
}

export async function recordAttempt(
  db: Db,
  userId: string,
  a: { problemId: string; type: string; result: AttemptResult; detail?: unknown },
): Promise<void> {
  await db.insert(attempt).values({ userId, problemId: a.problemId, type: a.type, result: a.result, detail: a.detail ?? null })
}

export async function getHomeProgress(db: Db, userId: string): Promise<HomeProgress> {
  const [last] = await db
    .select()
    .from(roundProgress)
    .where(eq(roundProgress.userId, userId))
    .orderBy(desc(roundProgress.updatedAt))
    .limit(1)
  const done = await db
    .select({ unitId: roundProgress.unitId, roundId: roundProgress.roundId })
    .from(roundProgress)
    .where(and(eq(roundProgress.userId, userId), isNotNull(roundProgress.completedAt)))
  return {
    last: last ? { unitId: last.unitId, roundId: last.roundId, step: last.step, completed: last.completedAt !== null } : null,
    completed: done.map((d) => `${d.unitId}/${d.roundId}`),
  }
}
