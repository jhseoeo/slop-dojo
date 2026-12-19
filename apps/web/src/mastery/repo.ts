// 숙련도 저장. 시도 기록과 숙련도 갱신은 한 트랜잭션이다. 시도·숙련도·복습은 언어마다 따로다.
import { and, eq, gt, inArray, isNotNull, max, sql } from 'drizzle-orm'
import type { BundledProblem, ContentBundle } from '../content/build.ts'
import type { Round } from '../content/schema.ts'
import type { Db } from '../db/client.ts'
import type { LanguageId } from '../languages.ts'
import { attempt, roundExtras, roundProgress, skill } from '../db/schema.ts'
import type { AttemptResult } from '../progress/repo.ts'
import { applyOutcome, outcomesFor, type SkillEvent, type SkillKind, type SkillState } from './rules.ts'
import { pickExtras } from './schedule.ts'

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
  language: LanguageId,
  problem: BundledProblem,
  // keyResults: 리뷰 issue별·조건 쓰기 조건별 결과 (outcomesFor)
  a: { result: AttemptResult; detail?: unknown; keyResults?: AttemptResult[] },
  now = new Date(),
): Promise<SkillEvent[]> {
  const outcomes = outcomesFor(problem, a.result, a.keyResults)
  return db.transaction(async (tx) => {
    // 사용자마다 한 번에 하나씩. 아직 없는 skill 행은 FOR UPDATE로 잠글 수 없어서, 탭 두 개에서 동시에 처음 기록하면
    // 한쪽 갱신이 사라질 수 있다.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`)
    await tx
      .insert(attempt)
      .values({ userId, language, problemId: problem.id, type: problem.type, result: a.result, detail: a.detail ?? null, createdAt: now })
    const tags = outcomes.map((o) => o.tagId)
    const rows =
      tags.length === 0
        ? []
        : await tx
            .select()
            .from(skill)
            .where(and(eq(skill.userId, userId), eq(skill.language, language), inArray(skill.tagId, tags)))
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
        .values({ userId, language, kind, tagId, ...values, updatedAt: now })
        .onConflictDoUpdate({ target: [skill.userId, skill.language, skill.kind, skill.tagId], set: { ...values, updatedAt: now } })
    }
    return events
  })
}

export async function getSkills(db: Db, userId: string, language: LanguageId): Promise<SkillState[]> {
  const rows = await db
    .select()
    .from(skill)
    .where(and(eq(skill.userId, userId), eq(skill.language, language))).orderBy(skill.kind, skill.tagId)
  return rows.map(toState)
}

// 배운 개념 = 끝낸 회차의 개념 ∪ 지금 회차의 개념 ∪ 한 번이라도 센 개념 (설계 3.6 선행 개념 판단).
export async function getLearnedConcepts(db: Db, userId: string, language: LanguageId, content: ContentBundle, current: Round): Promise<Set<string>> {
  const learned = new Set(current.concepts)
  const done = await db
    .select({ unitId: roundProgress.unitId, roundId: roundProgress.roundId })
    .from(roundProgress)
    .where(and(eq(roundProgress.userId, userId), eq(roundProgress.language, language), isNotNull(roundProgress.completedAt)))
  for (const d of done) {
    const r = content.curriculum.units.find((u) => u.id === d.unitId)?.rounds.find((r) => r.id === d.roundId)
    for (const c of r?.concepts ?? []) learned.add(c)
  }
  const counted = await db
    .select({ tagId: skill.tagId })
    .from(skill)
    .where(and(eq(skill.userId, userId), eq(skill.language, language), eq(skill.kind, 'concept'), gt(skill.count, 0)))
  for (const c of counted) learned.add(c.tagId)
  return learned
}

export async function getLastAttempts(db: Db, userId: string, language: LanguageId): Promise<Map<string, Date>> {
  const rows = await db
    .select({ problemId: attempt.problemId, at: max(attempt.createdAt) })
    .from(attempt)
    .where(and(eq(attempt.userId, userId), eq(attempt.language, language)))
    .groupBy(attempt.problemId)
  return new Map(rows.flatMap((r) => (r.at ? [[r.problemId, new Date(r.at)] as const] : [])))
}

export async function getRoundExtras(db: Db, userId: string, language: LanguageId, unitId: string, roundId: string): Promise<string[] | null> {
  const [row] = await db
    .select({ problems: roundExtras.problems })
    .from(roundExtras)
    .where(
      and(eq(roundExtras.userId, userId), eq(roundExtras.language, language), eq(roundExtras.unitId, unitId), eq(roundExtras.roundId, roundId)),
    )
  return row ? row.problems : null
}

export async function setRoundExtras(
  db: Db,
  userId: string,
  language: LanguageId,
  unitId: string,
  roundId: string,
  problems: string[],
): Promise<void> {
  await db
    .insert(roundExtras)
    .values({ userId, language, unitId, roundId, problems })
    .onConflictDoUpdate({
      target: [roundExtras.userId, roundExtras.language, roundExtras.unitId, roundExtras.roundId],
      set: { problems, createdAt: new Date() },
    })
}

// 저장된 덧붙인 문제 중 지금 콘텐츠에 있는 것. 회차 화면과 단계 저장 검증이 같은 목록을 본다.
export async function storedRoundExtras(
  db: Db,
  userId: string,
  language: LanguageId,
  content: ContentBundle,
  unitId: string,
  roundId: string,
): Promise<string[]> {
  const ids = (await getRoundExtras(db, userId, language, unitId, roundId)) ?? []
  return ids.filter((id) => Object.hasOwn(content.problems, id))
}

// 회차를 열 때의 덧붙인 문제 (설계 3.6). 새로 열면(resuming=false) 고르고 저장한다. 이어서 할 때는 저장한 것을 쓰고,
// 저장한 게 없을 때만 고른다.
export async function openRoundExtras(
  db: Db,
  userId: string,
  language: LanguageId,
  content: ContentBundle,
  unitId: string,
  round: Round,
  opts: { resuming: boolean; learned: Set<string>; now: Date },
): Promise<string[]> {
  if (opts.resuming && (await getRoundExtras(db, userId, language, unitId, round.id)) !== null) {
    return storedRoundExtras(db, userId, language, content, unitId, round.id)
  }
  const [skills, lastAttempt] = await Promise.all([getSkills(db, userId, language), getLastAttempts(db, userId, language)])
  const extras = pickExtras({ content, round, skills, lastAttempt, learned: opts.learned, now: opts.now })
  await setRoundExtras(db, userId, language, unitId, round.id, extras)
  return extras
}
