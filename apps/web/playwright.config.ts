import { defineConfig, devices } from '@playwright/test'

const PORT = 3100

export default defineConfig({
  testDir: './e2e',
  // 테스트마다 새 브라우저 컨텍스트(빈 Cache Storage)라 실행기를 쓰는 테스트는 매번 툴체인(~73MB)을 받는다.
  timeout: 180_000,
  expect: { timeout: 15_000 },
  workers: 2,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: `http://localhost:${PORT}` },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: `bash scripts/copy-artifacts.sh && export PROLANG_E2E=1 PROLANG_CONTENT_DIR=test/fixtures/content/go PROLANG_GRADER=fake PROLANG_DAILY_GRADES=3 PGLITE_DIR=memory:// BETTER_AUTH_URL=http://localhost:${PORT} BETTER_AUTH_SECRET=e2e-secret-e2e-secret-e2e-secret-00 && pnpm build && pnpm start -p ${PORT}`,
    url: `http://localhost:${PORT}/`,
    reuseExistingServer: false,
    timeout: 300_000,
  },
})
