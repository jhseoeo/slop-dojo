import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // PGlite를 새로 여는 테스트는 한가할 때도 14초까지 걸리고, 파이프라인 테스트나 다른 웹 테스트와 겹치면 45초까지 간다.
  test: { environment: 'node', include: ['test/**/*.test.ts'], exclude: ['test/fixtures/**'], testTimeout: 90_000, hookTimeout: 90_000 },
})
