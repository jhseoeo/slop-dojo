import { cpSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PGlite } from '@electric-sql/pglite'
import { sql } from 'drizzle-orm'
import { drizzle } from 'drizzle-orm/pglite'
import { migrate } from 'drizzle-orm/pglite/migrator'
import { expect, test } from 'vitest'
import { openPglite } from '@/db/client'
import { testDb } from './helpers/db.ts'

test('migrations create auth tables', async () => {
  const db = await testDb()
  const r = (await db.execute(sql`select table_name from information_schema.tables where table_schema = 'public'`)) as unknown as {
    rows: { table_name: string }[]
  }
  expect(r.rows.map((x) => x.table_name)).toEqual(expect.arrayContaining(['user', 'session', 'account', 'verification']))
})

test('local PGlite creates missing parent folders', async () => {
  const dir = join(mkdtempSync(join(tmpdir(), 'prolang-')), 'a', 'pglite')
  const pglite = openPglite(dir)
  expect((await pglite.query('select 1 as x')).rows).toEqual([{ x: 1 }])
  await pglite.close()
})

// 0004(언어 열)는 운영의 기존 행을 지우지 않고 'go'로 채워야 한다. 0003까지 적용한 DB에 행을 넣고 나머지를 적용해 본다.
test('language migration keeps existing rows as go', async () => {
  const before = mkdtempSync(join(tmpdir(), 'prolang-mig-'))
  cpSync('drizzle', before, { recursive: true })
  const journalPath = join(before, 'meta', '_journal.json')
  const journal = JSON.parse(readFileSync(journalPath, 'utf8')) as { entries: { tag: string }[] }
  const upto = journal.entries.findIndex((e) => e.tag.startsWith('0004_'))
  expect(upto).toBeGreaterThan(0)
  writeFileSync(journalPath, JSON.stringify({ ...journal, entries: journal.entries.slice(0, upto) }))

  const db = drizzle(new PGlite())
  await migrate(db, { migrationsFolder: before })
  await db.execute(sql`insert into "user" (id, name, email) values ('u1', 'A', 'a@example.test')`)
  await db.execute(sql`insert into round_progress (user_id, unit_id, round_id, step) values ('u1', 'basics', 'maps', 3)`)
  await db.execute(sql`insert into round_extras (user_id, unit_id, round_id, problems) values ('u1', 'basics', 'maps', '["quiz.maps.002"]')`)
  await db.execute(sql`insert into skill (user_id, kind, tag_id, count) values ('u1', 'pitfall', 'zero-value', 2)`)
  await db.execute(sql`insert into attempt (user_id, problem_id, type, result) values ('u1', 'quiz.maps.001', 'quiz', 'correct')`)

  await migrate(db, { migrationsFolder: 'drizzle' })
  const rows = async (q: ReturnType<typeof sql>) => ((await db.execute(q)) as unknown as { rows: unknown[] }).rows
  expect(await rows(sql`select language, unit_id, round_id, step from round_progress`)).toEqual([
    { language: 'go', unit_id: 'basics', round_id: 'maps', step: 3 },
  ])
  expect(await rows(sql`select language, problems from round_extras`)).toEqual([{ language: 'go', problems: ['quiz.maps.002'] }])
  expect(await rows(sql`select language, tag_id, count from skill`)).toEqual([{ language: 'go', tag_id: 'zero-value', count: 2 }])
  expect(await rows(sql`select language, problem_id from attempt`)).toEqual([{ language: 'go', problem_id: 'quiz.maps.001' }])
  // 새 기본 키: 같은 회차라도 언어가 다르면 다른 행이다.
  await db.execute(sql`insert into round_progress (user_id, language, unit_id, round_id, step) values ('u1', 'python', 'basics', 'maps', 1)`)
  await expect(
    db.execute(sql`insert into round_progress (user_id, language, unit_id, round_id, step) values ('u1', 'go', 'basics', 'maps', 1)`),
  ).rejects.toThrow()
})
