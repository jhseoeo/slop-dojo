// 진도와 시도 기록 저장. db를 받아서 테스트가 메모리 DB로 돌린다. 진도는 언어마다 따로다.
import { and, desc, eq, isNotNull, sql } from 'drizzle-orm'
import type { Db } from '../db/client.ts'
import { roundProgress } from '../db/schema.ts'
import { isLanguageId, type LanguageId } from '../languages.ts'

export type AttemptResult = 'correct' | 'partial' | 'wrong'
export type LastPosition = { unitId: string; roundId: string; step: number; completed: boolean }
export type HomeProgress = { last: LastPosition | null; completed: string[] }

const KEY = [roundProgress.userId, roundProgress.language, roundProgress.unitId, roundProgress.roundId]

export async function saveStep(
  db: Db,
  userId: string,
  language: LanguageId,
  unitId: string,
  roundId: string,
  step: number,
  now = new Date(),
): Promise<void> {
  await db
    .insert(roundProgress)
    .values({ userId, language, unitId, roundId, step, updatedAt: now })
    .onConflictDoUpdate({ target: KEY, set: { step, updatedAt: now } })
}

// 처음 끝낸 시각을 남긴다. 다시 끝내도 바뀌지 않는다.
export async function completeRound(db: Db, userId: string, language: LanguageId, unitId: string, roundId: string, now = new Date()): Promise<void> {
  await db
    .insert(roundProgress)
    .values({ userId, language, unitId, roundId, step: 1, completedAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: KEY,
      set: { completedAt: sql`coalesce(${roundProgress.completedAt}, ${now.toISOString()}::timestamptz)`, updatedAt: now },
    })
}

// 한 언어의 단원 목록이 쓰는 진도: 그 언어에서 마지막으로 연 회차와 끝낸 회차들.
export async function getHomeProgress(db: Db, userId: string, language: LanguageId): Promise<HomeProgress> {
  const mine = and(eq(roundProgress.userId, userId), eq(roundProgress.language, language))
  const [last] = await db.select().from(roundProgress).where(mine).orderBy(desc(roundProgress.updatedAt)).limit(1)
  const done = await db
    .select({ unitId: roundProgress.unitId, roundId: roundProgress.roundId })
    .from(roundProgress)
    .where(and(mine, isNotNull(roundProgress.completedAt)))
  return {
    last: last ? toPosition(last) : null,
    completed: done.map((d) => `${d.unitId}/${d.roundId}`),
  }
}

// 언어와 상관없이 마지막으로 연 회차. 언어 고르는 화면의 "이어서 하기"가 쓴다.
export async function getLastPosition(db: Db, userId: string): Promise<(LastPosition & { language: LanguageId }) | null> {
  const rows = await db
    .select()
    .from(roundProgress)
    .where(eq(roundProgress.userId, userId))
    .orderBy(desc(roundProgress.updatedAt))
    .limit(1)
  const last = rows[0]
  return last && isLanguageId(last.language) ? { language: last.language, ...toPosition(last) } : null
}

function toPosition(r: typeof roundProgress.$inferSelect): LastPosition {
  return { unitId: r.unitId, roundId: r.roundId, step: r.step, completed: r.completedAt !== null }
}
