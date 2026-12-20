import { anonTest, expect, test } from './fixtures'

anonTest.use({ locale: 'ko-KR' })
test.use({ locale: 'ko-KR' })

anonTest('logged-out visit redirects to login with next', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await expect(page).toHaveURL(/\/login\?next=%2Flearn%2Fgo%2Fbasics%2Fmaps$/)
  await expect(page.getByRole('button', { name: 'GitHub로 계속하기' })).toBeVisible()
})

anonTest('login page shows error message', async ({ page }) => {
  await page.goto('/login?error=access_denied')
  await expect(page.getByRole('main').getByRole('alert')).toContainText('로그인하지 못했어요')
})

anonTest('dev login enters the app and returns to next', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '개발용 계정으로 로그인' }).click()
  await expect(page).toHaveURL(/\/learn\/go\/basics\/maps$/)
})

test('logged-in user sees name and can log out', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('banner').getByText('E2E')).toBeVisible()
  await page.getByRole('button', { name: '로그아웃' }).click()
  await expect(page).toHaveURL(/\/login/)
  await page.goto('/')
  await expect(page).toHaveURL(/\/login/)
})
