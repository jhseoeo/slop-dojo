// 앱 테이블 (진도, 시도 기록, 채점 사용량). 인증 테이블은 auth-schema.ts.
// 진도·시도·숙련도·복습은 언어마다 따로다(language). 채점 사용량은 언어와 상관없이 사용자·날짜별이다.
import { bigserial, date, index, integer, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'
import { user } from './auth-schema.ts'

// 회차별 진행. 마지막으로 연 회차(updatedAt 최신)가 "이어서 하기" 위치다.
export const roundProgress = pgTable(
  'round_progress',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // 학습 언어 (src/languages.ts). 처음엔 Go뿐이라 기존 행은 'go'다.
    language: text('language').notNull().default('go'),
    unitId: text('unit_id').notNull(),
    roundId: text('round_id').notNull(),
    step: integer('step').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.language, t.unitId, t.roundId] })],
)

// 문제 시도 기록. 웹 앱 3의 숙련도·간격 반복이 이걸 읽는다.
export const attempt = pgTable(
  'attempt',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // 학습 언어 (src/languages.ts). 처음엔 Go뿐이라 기존 행은 'go'다.
    language: text('language').notNull().default('go'),
    problemId: text('problem_id').notNull(),
    type: text('type').notNull(),
    result: text('result').notNull(), // 'correct' | 'partial' | 'wrong'
    detail: jsonb('detail'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('attempt_user_language_created_idx').on(t.userId, t.language, t.createdAt)],
)

// 하루 AI 채점 사용량 (설계 5.2 남용 방지). day는 UTC 날짜.
export const gradingUsage = pgTable(
  'grading_usage',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    day: date('day').notNull(),
    count: integer('count').notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
)

// 개념·함정별 숙련도 (설계 3.5, 7). 규칙은 src/mastery/rules.ts.
export const skill = pgTable(
  'skill',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // 학습 언어 (src/languages.ts). 처음엔 Go뿐이라 기존 행은 'go'다.
    language: text('language').notNull().default('go'),
    kind: text('kind').notNull(), // 'concept' | 'pitfall'
    tagId: text('tag_id').notNull(),
    count: integer('count').notNull().default(0),
    problems: jsonb('problems').$type<string[]>().notNull().default([]),
    lastCountedAt: timestamp('last_counted_at', { withTimezone: true }),
    dueAt: timestamp('due_at', { withTimezone: true }),
    firstCaughtAt: timestamp('first_caught_at', { withTimezone: true }),
    masteredAt: timestamp('mastered_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.language, t.kind, t.tagId] })],
)

// 회차를 열 때 스케줄러가 덧붙인 복습 문제 (설계 3.6). 새로고침·이어서 하기에서 같은 문제가 나오게 저장한다.
// round_progress와 따로 두는 것은 고르기만 해도 "마지막 위치"(updatedAt)가 바뀌지 않게 하려는 것.
export const roundExtras = pgTable(
  'round_extras',
  {
    userId: text('user_id')
      .notNull()
      .references(() => user.id, { onDelete: 'cascade' }),
    // 학습 언어 (src/languages.ts). 처음엔 Go뿐이라 기존 행은 'go'다.
    language: text('language').notNull().default('go'),
    unitId: text('unit_id').notNull(),
    roundId: text('round_id').notNull(),
    problems: jsonb('problems').$type<string[]>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.language, t.unitId, t.roundId] })],
)
