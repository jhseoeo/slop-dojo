// 선택 쓰기 문제: 레슨을 끝낸 화면에서만 열고, 안 풀어도 레슨은 끝난다. 회차 maps는 5단계, 6은 끝 화면, 7이 선택 문제다.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR' })

const SOLUTION = readFileSync('test/fixtures/content/go/problems/write.maps.002/solution/main.go', 'utf8')
const step = (page: Page) => page.locator('[data-step="write.maps.002"]')
const offer = (page: Page) => page.locator('[data-optional="write.maps.002"]')

async function finish(page: Page) {
  await page.goto('/learn/go/basics/maps?step=5')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
}

test('skipping the optional problem still finishes the lesson', async ({ page }) => {
  await finish(page)
  await expect(offer(page)).toContainText('함수 직접 써 보기 (선택)')
  await expect(offer(page)).toContainText('레슨은 여기서 끝났어요.')
  await expect(offer(page).getByRole('button', { name: '써 보기' })).not.toHaveClass(/btn-primary/)
  await expect(async () => {
    await page.goto('/learn/go')
    await expect(page.getByRole('img', { name: '완료' })).toHaveCount(1, { timeout: 1000 })
  }).toPass()
})

test('opening, reloading and leaving the optional problem', async ({ page }) => {
  await finish(page)
  await offer(page).getByRole('button', { name: '써 보기' }).click()
  await expect(step(page)).toBeVisible()
  await expect(page).toHaveURL(/\?step=7$/)
  await expect(page.getByText('선택 문제예요. 안 풀어도 레슨은 끝났어요.')).toBeVisible()
  await expect(page.getByRole('button', { name: '다음' })).toHaveCount(0)
  await page.reload()
  await expect(step(page)).toBeVisible()
  await page.getByRole('button', { name: '끝 화면으로' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\?step=6$/)
})

test('solving the optional problem', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=7')
  await step(page).locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(SOLUTION)
  await step(page).getByRole('button', { name: '채점' }).click()
  await expect(step(page).locator('[data-status="pass"]')).toHaveCount(3)
  const back = page.getByRole('button', { name: '끝 화면으로' })
  await expect(back).toHaveClass(/btn-primary/)
  await back.click()
  await expect(offer(page)).toContainText('맞음')
})
