import { sql } from 'drizzle-orm'
import { expect, test } from 'vitest'
import { testDb } from './helpers/db.ts'

test('migrations create auth tables', async () => {
  const db = await testDb()
  const r = (await db.execute(sql`select table_name from information_schema.tables where table_schema = 'public'`)) as unknown as {
    rows: { table_name: string }[]
  }
  expect(r.rows.map((x) => x.table_name)).toEqual(expect.arrayContaining(['user', 'session', 'account', 'verification']))
})
