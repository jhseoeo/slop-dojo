// 로그인 화면의 "개발용 계정으로 로그인"(dev@prolang.local, 없으면 만든다)으로 들어가 쿠키를 저장한다.
// 이 버튼은 NODE_ENV=development나 PROLANG_E2E=1일 때만 보인다 (src/auth/config.ts).
import { expect, test as setup } from '@playwright/test'
import { authFile } from './auth-file.ts'

setup.use({ locale: 'ko-KR' })

setup('log in as the dev account', async ({ page }) => {
  await page.goto('/login')
  await page.getByRole('button', { name: '개발용 계정으로 로그인' }).click()
  await expect(page).toHaveURL((u) => u.pathname === '/')
  await page.context().storageState({ path: authFile(!!process.env.PROLANG_E2E_BASE_URL) })
})
