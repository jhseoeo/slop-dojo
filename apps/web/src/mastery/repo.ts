// 숙련도 저장. 시도 기록과 숙련도 갱신은 한 트랜잭션이다.
import { and, eq, inArray } from 'drizzle-orm'
import type { BundledProblem } from '../content/build.ts'
import type { Db } from '../db/client.ts'
import { attempt, skill } from '../db/schema.ts'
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
