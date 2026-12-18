// 운영 DB 마이그레이션 (prebuild). DATABASE_URL이 없으면(로컬·e2e는 PGlite) 건너뛴다.
// Neon 연결은 DATABASE_URL이 풀러(pgbouncer)를 거치므로, 있으면 직접 연결(DATABASE_URL_UNPOOLED)로 마이그레이션한다.
import { drizzle } from 'drizzle-orm/node-postgres'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import pg from 'pg'

const url = process.env.DATABASE_URL_UNPOOLED || process.env.DATABASE_URL
if (!url) {
  console.log('db:migrate: DATABASE_URL not set, skip')
} else {
  const pool = new pg.Pool({ connectionString: url })
  try {
    await migrate(drizzle(pool), { migrationsFolder: 'drizzle' })
    console.log('db:migrate: done')
  } finally {
    await pool.end()
  }
}
