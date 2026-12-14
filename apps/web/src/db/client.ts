// DB 연결. DATABASE_URL이 있으면 Postgres(pg), 없으면 PGlite(프로세스 안 Postgres, 개발·e2e).
import { mkdirSync } from 'node:fs'
import { PGlite } from '@electric-sql/pglite'
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres'
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator'
import pg from 'pg'
import * as authSchema from './auth-schema.ts'
import * as appSchema from './schema.ts'

export const schema = { ...authSchema, ...appSchema }
export type Db = PgDatabase<PgQueryResultHKT, typeof schema>

type Holder = { db: Db; pglite?: PGlite; migrated?: Promise<void> }

// 개발 서버는 같은 모듈을 여러 번 읽을 수 있다. PGlite 하나를 두 번 열면 데이터가 깨지므로 프로세스에 하나만 둔다.
const g = globalThis as typeof globalThis & { __prolangDb?: Holder }

function open(): Holder {
  const env = process.env
  if (env.DATABASE_URL) {
    return { db: drizzlePg(new pg.Pool({ connectionString: env.DATABASE_URL }), { schema }) as unknown as Db }
  }
  if (env.NODE_ENV === 'production' && env.PROLANG_E2E !== '1') throw new Error('DATABASE_URL is required')
  const pglite = openPglite(env.PGLITE_DIR ?? '.data/pglite')
  return { db: drizzlePglite(pglite, { schema }) as unknown as Db, pglite }
}

// PGlite는 폴더를 한 단계만 만든다. 위 폴더(.data)가 없으면 열리지 않으므로 먼저 만든다.
export function openPglite(dir: string): PGlite {
  if (!dir.includes('://')) mkdirSync(dir, { recursive: true })
  return new PGlite(dir)
}

function holder(): Holder {
  return (g.__prolangDb ??= open())
}

export function getDb(): Db {
  return holder().db
}

// PGlite면 마이그레이션을 적용한다 (서버 시작 때 instrumentation이 부른다). 운영 DB는 배포 때 db:migrate로.
export function migrateLocalDb(): Promise<void> {
  const h = holder()
  if (!h.pglite) return Promise.resolve()
  h.migrated ??= migratePglite(drizzlePglite(h.pglite), { migrationsFolder: 'drizzle' })
  return h.migrated
}
