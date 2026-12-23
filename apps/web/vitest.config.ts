import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // PGlite 테스트 파일이 동시에 돌면 마이그레이션만 수 초 걸린다. 기본 5초면 가끔 넘는다.
  test: { environment: 'node', include: ['test/**/*.test.ts'], exclude: ['test/fixtures/**'], testTimeout: 20_000, hookTimeout: 20_000 },
})
