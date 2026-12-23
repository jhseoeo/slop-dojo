import { anonTest, expect, test, type Page } from './fixtures'

// 영어 콘텐츠가 생길 때까지 영어 화면은 닫혀 있다 (src/i18n/locale.ts OPEN_LOCALES). 브라우저가 영어여도, 전에 영어를 골랐어도 한국어다.
async function expectKorean(page: Page) {
  await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
  await expect(page.getByRole('button', { name: /^(English|한국어)$/ })).toHaveCount(0)
}
const chooseEnglishBefore = async (page: Page, baseURL: string | undefined) => page.context().addCookies([{ name: 'prolang-locale', value: 'en', url: baseURL! }])

test.describe('English browser', () => {
  test.use({ locale: 'en-US' })

  test('gets Korean, with or without a leftover English cookie', async ({ page, baseURL }) => {
    for (const before of [false, true]) {
      if (before) await chooseEnglishBefore(page, baseURL)
      await page.goto('/learn/go/basics/maps?step=4')
      await expectKorean(page)
      await expect(page.locator('[data-summary]:visible').getByText('이 코드는 무엇을 하나요?')).toBeVisible()
      await page.goto('/dex/go')
      await expectKorean(page)
      await expect(page.getByRole('link', { name: '도감' })).toBeVisible()
    }
  })

  test('there is no English address', async ({ page }) => {
    const r = await page.goto('/en')
    expect(r!.status()).toBe(404)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ko')
    await expect(page.locator('link[hreflang]')).toHaveCount(0)
  })
})

anonTest.describe('English browser, logged out', () => {
  anonTest.use({ locale: 'en-US' })

  anonTest('sees the login page in Korean', async ({ page, baseURL }) => {
    for (const before of [false, true]) {
      if (before) await chooseEnglishBefore(page, baseURL)
      await page.goto('/')
      await expect(page).toHaveURL(/\/login/)
      await expectKorean(page)
      await expect(page.getByRole('button', { name: /로그인/ }).first()).toBeVisible()
    }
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
