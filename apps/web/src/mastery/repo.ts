// 숙련도 저장. 시도 기록과 숙련도 갱신은 한 트랜잭션이다.
import { and, eq, gt, inArray, isNotNull, max } from 'drizzle-orm'
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import type { Round } from '../content/schema.ts'
import type { Db } from '../db/client.ts'
import { attempt, roundExtras, roundProgress, skill } from '../db/schema.ts'
import type { AttemptResult } from '../progress/repo.ts'
import { applyOutcome, outcomesFor, type SkillEvent, type SkillKind, type SkillState } from './rules.ts'

type SkillRow = typeof skill.$inferSelect

function toState(r: SkillRow): SkillState {
  return {
    kind: r.kind as SkillKind,
    tagId: r.tagId,
    count: r.count,
    problems: r.problems,
    lastCountedAt: r.lastCountedAt,
    dueAt: r.dueAt,
    firstCaughtAt: r.firstCaughtAt,
    masteredAt: r.masteredAt,
  }
}

export async function recordAndLearn(
  db: Db,
  userId: string,
  problem: BundledProblem,
  a: { result: AttemptResult; detail?: unknown; issueResults?: AttemptResult[] },
  now = new Date(),
): Promise<SkillEvent[]> {
  const outcomes = outcomesFor(problem, a.result, a.issueResults)
  return db.transaction(async (tx) => {
    await tx
      .insert(attempt)
      .values({ userId, problemId: problem.id, type: problem.type, result: a.result, detail: a.detail ?? null, createdAt: now })
    const tags = outcomes.map((o) => o.tagId)
    const rows =
      tags.length === 0
        ? []
        : await tx
            .select()
            .from(skill)
            .where(and(eq(skill.userId, userId), inArray(skill.tagId, tags)))
            .for('update')
    const prev = new Map(rows.map((r) => [`${r.kind}:${r.tagId}`, toState(r)]))
    const events: SkillEvent[] = []
    for (const o of outcomes) {
      const before = prev.get(`${o.kind}:${o.tagId}`)
      const { next, changed, event } = applyOutcome(before, o, problem.id, now)
      if (event) events.push(event)
      if (!changed) continue
      const { kind, tagId, ...values } = next
      await tx
        .insert(skill)
        .values({ userId, kind, tagId, ...values, updatedAt: now })
        .onConflictDoUpdate({ target: [skill.userId, skill.kind, skill.tagId], set: { ...values, updatedAt: now } })
    }
    return events
  })
}

export async function getSkills(db: Db, userId: string): Promise<SkillState[]> {
  const rows = await db.select().from(skill).where(eq(skill.userId, userId)).orderBy(skill.kind, skill.tagId)
  return rows.map(toState)
}

// 배운 개념 = 끝낸 회차의 개념 ∪ 지금 회차의 개념 ∪ 한 번이라도 센 개념 (설계 3.6 선행 개념 판단).
export async function getLearnedConcepts(db: Db, userId: string, content: ContentBundle, current: Round): Promise<Set<string>> {
  const learned = new Set(current.concepts)
  const done = await db
    .select({ unitId: roundProgress.unitId, roundId: roundProgress.roundId })
    .from(roundProgress)
    .where(and(eq(roundProgress.userId, userId), isNotNull(roundProgress.completedAt)))
  for (const d of done) {
    const r = content.curriculum.units.find((u) => u.id === d.unitId)?.rounds.find((r) => r.id === d.roundId)
    for (const c of r?.concepts ?? []) learned.add(c)
  }
  const counted = await db
    .select({ tagId: skill.tagId })
    .from(skill)
    .where(and(eq(skill.userId, userId), eq(skill.kind, 'concept'), gt(skill.count, 0)))
  for (const c of counted) learned.add(c.tagId)
  return learned
}

export async function getLastAttempts(db: Db, userId: string): Promise<Map<string, Date>> {
  const rows = await db
    .select({ problemId: attempt.problemId, at: max(attempt.createdAt) })
    .from(attempt)
    .where(eq(attempt.userId, userId))
    .groupBy(attempt.problemId)
  return new Map(rows.flatMap((r) => (r.at ? [[r.problemId, new Date(r.at)] as const] : [])))
}

export async function getRoundExtras(db: Db, userId: string, unitId: string, roundId: string): Promise<string[] | null> {
  const [row] = await db
    .select({ problems: roundExtras.problems })
    .from(roundExtras)
    .where(and(eq(roundExtras.userId, userId), eq(roundExtras.unitId, unitId), eq(roundExtras.roundId, roundId)))
  return row ? row.problems : null
}

export async function setRoundExtras(db: Db, userId: string, unitId: string, roundId: string, problems: string[]): Promise<void> {
  await db
    .insert(roundExtras)
    .values({ userId, unitId, roundId, problems })
    .onConflictDoUpdate({ target: [roundExtras.userId, roundExtras.unitId, roundExtras.roundId], set: { problems, createdAt: new Date() } })
}
