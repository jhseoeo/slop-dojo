// auth.setup.ts가 저장한 로그인 상태만으로 로그인 뒤 화면이 열리는지 본다.
import { authedTest as test, expect } from './fixtures'

test.use({ locale: 'ko-KR' })

test('saved dev login opens a page behind login', async ({ page }) => {
  await page.goto('/learn/go')
  await expect(page).toHaveURL(/\/learn\/go$/)
  await expect(page.getByRole('heading', { name: '기초' })).toBeVisible()
  await expect(page.getByRole('banner').getByText('Dev')).toBeVisible()
})
