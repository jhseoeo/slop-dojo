import { defineConfig } from 'vitest/config'

// 한 테스트가 Pyodide를 하나씩 띄운다. 띄우는 데 1초쯤 걸린다.
export default defineConfig({ test: { include: ['test/*.test.ts'], globals: true, testTimeout: 30_000 } })
