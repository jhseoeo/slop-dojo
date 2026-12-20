// 저장한 dev 로그인 상태로 Chromium을 띄우고 DevTools 포트를 연다. 로그인 뒤 화면을 impeccable로 검사할 때 쓴다:
//   node scripts/authed-browser.ts http://localhost:3000/learn/go   (Ctrl-C로 닫는다)
//   npx impeccable detect --cdp 9333 --target /learn/go --json
// 로그인 상태 파일은 먼저 만든다: PROLANG_E2E_BASE_URL=http://localhost:3000 pnpm e2e --project=setup
// 9222는 평소 쓰는 Chrome이 잡고 있을 수 있어 9333을 기본으로 한다 (CDP_PORT로 바꾼다).
import { existsSync } from 'node:fs'
import { chromium } from '@playwright/test'
import { authFile } from '../e2e/auth-file.ts'

const url = process.argv[2] ?? 'http://localhost:3000/'
const port = process.env.CDP_PORT ?? '9333'
const state = authFile(true)
if (!existsSync(state)) {
  console.error(`${state} not found. Run: PROLANG_E2E_BASE_URL=http://localhost:3000 pnpm e2e --project=setup`)
  process.exit(1)
}

const browser = await chromium.launch({ args: [`--remote-debugging-port=${port}`] })
const context = await browser.newContext({ storageState: state, viewport: { width: 1280, height: 800 } })
const page = await context.newPage()
await page.goto(url)
if (new URL(page.url()).pathname === '/login') {
  console.error('Redirected to /login: the saved session is stale. Re-run the setup command above.')
  await browser.close()
  process.exit(1)
}
console.log(`ready: ${page.url()} (CDP port ${port})`)
process.on('SIGINT', () => void browser.close().then(() => process.exit(0)))
await new Promise(() => {})
