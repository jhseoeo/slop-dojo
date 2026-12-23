import { defineConfig } from 'vitest/config'

// test/fixtures의 *.test.ts는 일부러 실패하는 것이 섞인 입력이다.
export default defineConfig({ test: { include: ['test/*.test.ts'], globals: true, testTimeout: 30_000 } })
