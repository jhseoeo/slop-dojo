import { expect, test } from './fixtures'

test.describe('English browser', () => {
  test.use({ locale: 'en-US' })

  test('gets English UI and can switch to Korean', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByRole('link', { name: 'Slop Dojo' })).toBeVisible()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await page.getByRole('button', { name: '한국어' }).click()
    await expect(page.getByRole('button', { name: '한국어' })).toHaveAttribute('aria-pressed', 'true')
    await page.reload()
    await expect(page.getByRole('button', { name: '한국어' })).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
  })
})

test.describe('narrow window', () => {
  test.use({ locale: 'ko-KR', viewport: { width: 390, height: 844 } })

  test('shows the desktop-only notice', async ({ page }) => {
    await page.goto('/')
    await expect(page.getByText('데스크톱에서 이용해 주세요')).toBeVisible()
    await expect(page.locator('main')).toBeHidden()
  })
})
