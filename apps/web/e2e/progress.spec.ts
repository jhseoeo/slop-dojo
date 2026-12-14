import { expect, test } from './fixtures'

test.use({ locale: 'ko-KR' })

test('home offers to continue where the learner left off', async ({ page }) => {
  await page.goto('/learn/basics/maps')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('2 / 4')).toBeVisible()
  // 저장은 기다리지 않고 보내므로 홈이 반영할 때까지 다시 연다.
  await expect(async () => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: /이어서 하기/ })).toHaveAttribute('href', '/learn/basics/maps?step=2', { timeout: 1000 })
  }).toPass()
  await page.getByRole('link', { name: /이어서 하기/ }).click()
  await expect(page).toHaveURL(/\/learn\/basics\/maps\?step=2$/)
  await expect(page.getByText('2 / 4')).toBeVisible()
})

test('finished round is marked done on home', async ({ page }) => {
  await page.goto('/learn/basics/maps?step=4')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('회차를 마쳤다')).toBeVisible()
  await expect(async () => {
    await page.goto('/')
    await expect(page.locator('ol a[href="/learn/basics/maps"]').getByRole('img', { name: '완료' })).toBeVisible({ timeout: 1000 })
  }).toPass()
})

test('reloading the finished screen keeps it finished', async ({ page }) => {
  await page.goto('/learn/basics/maps?step=4')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('회차를 마쳤다')).toBeVisible()
  await expect(page).toHaveURL(/\?step=5$/)
  await page.reload()
  await expect(page.getByText('회차를 마쳤다')).toBeVisible()
})
