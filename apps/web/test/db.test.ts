import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sql } from 'drizzle-orm'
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
