import { defineConfig } from 'vitest/config'

export default defineConfig({ cacheDir: '/tmp/prolang-parity-cache', test: { include: ['parity.test.ts'] } })
