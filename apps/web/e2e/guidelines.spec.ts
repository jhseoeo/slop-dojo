import { expect, test } from './fixtures'
import { unlock } from './review-helpers'

// Vercel Web Interface Guidelines 검수에서 나온 동작들.
test.use({ locale: 'ko-KR' })

test('current step is in the URL and survives a reload', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page).toHaveURL(/\?step=2$/)
  await page.reload()
  await expect(page.getByText('2 / 5')).toBeVisible()
  await page.goto('/learn/go/basics/maps?step=99')
  await expect(page.getByText('1 / 5')).toBeVisible() // 범위 밖은 처음으로
})

test('moving to the next step scrolls to the top', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 500 })
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '다음' }).scrollIntoViewIfNeeded()
  expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0)
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('2 / 5')).toBeVisible()
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0)
})

test('review submit explains a missing reason instead of staying disabled', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=4')
  await unlock(page)
  const step = page.locator('[data-step="review.nil-map-write.001"]')
  await step.locator('[data-line="18"]').click()
  const submit = step.getByRole('button', { name: '제출' })
  await expect(submit).toBeEnabled()
  await submit.click()
  await expect(step.getByText('AI에게 보낼 지시를 한 줄 써 주자')).toBeVisible()
  await expect(step.getByLabel('main.go:18')).toBeFocused()
})

test('review code lines are real buttons', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=4')
  await unlock(page) // 줄은 무엇을 하는 코드인지 고른 뒤에 버튼이 된다
  const line = page.locator('[data-step="review.nil-map-write.001"] [data-line="18"]')
  expect(await line.evaluate((e) => e.tagName)).toBe('BUTTON')
  await line.focus()
  await page.keyboard.press('Enter')
  await expect(line).toHaveAttribute('aria-pressed', 'true')
})

test('code is excluded from automatic translation', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await expect(page.getByTestId('code-view').first()).toHaveAttribute('translate', 'no')
  await expect(page.getByTestId('expected-output')).toHaveAttribute('translate', 'no')
  await expect(page.locator('.markdown code').first()).toHaveAttribute('translate', 'no')
})

test('page declares both color schemes and a skip link', async ({ page }) => {
  await page.goto('/')
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).colorScheme)).toBe('light dark')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await page.keyboard.press('Tab')
  await expect(page.getByRole('link', { name: '본문으로 건너뛰기' })).toBeFocused()
})
