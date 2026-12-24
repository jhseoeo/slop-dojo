import { defineConfig, devices } from '@playwright/test'
import { authFile } from './e2e/auth-file.ts'

const PORT = 3100
// 이미 떠 있는 서버(예: next dev, http://localhost:3000)에 붙을 때만 준다. 그때는 빌드·서버 띄우기를 건너뛴다.
const external = process.env.PROLANG_E2E_BASE_URL

export default defineConfig({
  testDir: './e2e',
  // 테스트마다 새 브라우저 컨텍스트(빈 Cache Storage)라 실행기를 쓰는 테스트는 매번 툴체인(~73MB)을 받는다.
  timeout: 180_000,
  expect: { timeout: 15_000 },
  workers: 2,
  fullyParallel: true,
  reporter: [['list']],
  use: { baseURL: external ?? `http://localhost:${PORT}` },
  projects: [
    // 개발용 계정으로 한 번 로그인해 쿠키를 authFile에 저장한다 (https://playwright.dev/docs/auth).
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'], storageState: authFile(!!external) },
      testIgnore: /webkit-.*\.spec\.ts/,
      dependencies: ['setup'],
    },
    // Safari의 엔진으로는 실행기를 되풀이해 돌리는 것만 본다.
    {
      name: 'webkit',
      use: { ...devices['Desktop Safari'], storageState: authFile(!!external) },
      testMatch: /webkit-.*\.spec\.ts/,
      dependencies: ['setup'],
    },
  ],
  webServer: external
    ? undefined
    : {
        // --import: 날을 넘기는 조각을 서버 프로세스에 먼저 읽힌다 (e2e/time-server.ts). 그래서 pnpm start 대신 next를 바로 부른다.
        command: `bash scripts/copy-artifacts.sh && export PROLANG_E2E=1 PROLANG_CONTENT_DIR=test/fixtures/content PROLANG_GRADER=fake PROLANG_DAILY_GRADES=3 PGLITE_DIR=memory:// BETTER_AUTH_URL=http://localhost:${PORT} BETTER_AUTH_SECRET=e2e-secret-e2e-secret-e2e-secret-00 && pnpm build && exec node --disable-warning=ExperimentalWarning --import ./e2e/time-server.ts node_modules/next/dist/bin/next start -p ${PORT}`,
        url: `http://localhost:${PORT}/`,
        reuseExistingServer: false,
        timeout: 300_000,
      },
})
