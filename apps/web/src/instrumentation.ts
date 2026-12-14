// 서버가 요청을 받기 전에 한 번 돈다. PGlite(개발·e2e)면 여기서 마이그레이션을 적용한다.
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { migrateLocalDb } = await import('./db/client')
    await migrateLocalDb()
  }
}
