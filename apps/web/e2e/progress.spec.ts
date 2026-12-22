import { expect, test } from './fixtures'
import { line, mark, openReview, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

test('picker and unit list offer to continue where the learner left off', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('2 / 5')).toBeVisible()
  // 저장은 기다리지 않고 보내므로 홈이 반영할 때까지 다시 연다.
  await expect(async () => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: /이어서 하기/ })).toHaveAttribute('href', '/learn/go/basics/maps?step=2', { timeout: 1000 })
  }).toPass()
  await expect(page).toHaveURL(/\/learn\/go$/)
  await expect(page.getByRole('link', { name: /이어서 하기/ })).toHaveAttribute('href', '/learn/go/basics/maps?step=2')
  await page.getByRole('link', { name: /이어서 하기/ }).click()
  await expect(page).toHaveURL(/\/learn\/go\/basics\/maps\?step=2$/)
  await expect(page.getByText('2 / 5')).toBeVisible()
})

test('finished round is marked done on home', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=5')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(async () => {
    await page.goto('/learn/go')
    await expect(page.locator('ol a[href="/learn/go/basics/maps"]').getByRole('img', { name: '완료' })).toBeVisible({ timeout: 1000 })
  }).toPass()
})

test('reloading the finished screen keeps it finished', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=5')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\?step=6$/)
  await page.reload()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
})

test('answers given before a reload still show on the finished screen', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[wrong] 락을 걸어 줘')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'wrong')
  await page.reload()
  await expect(page.getByText('4 / 5')).toBeVisible()
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByRole('button', { name: '다음' }).click()
  const recap = page.locator('[data-recap] li')
  await expect(recap.filter({ hasText: '코드 리뷰' })).toHaveText('코드 리뷰틀림')
  await expect(recap.filter({ hasText: '건너뜀' })).toHaveCount(3)
  // 끝 화면에서 새로고침해도 남는다.
  await page.reload()
  await expect(recap.filter({ hasText: '코드 리뷰' })).toHaveText('코드 리뷰틀림')
})

test('continue skips a step that was already answered', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await page.goto('/learn/go')
  await page.getByRole('link', { name: /이어서 하기/ }).click()
  await expect(page.getByText('5 / 5')).toBeVisible()
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.locator('[data-recap] li').filter({ hasText: '코드 리뷰' })).toHaveText('코드 리뷰맞음')
})
