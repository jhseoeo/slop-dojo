// DESIGN.md 토큰이 화면에 적용됐는지 (색, 글꼴, 줄 상태).
import { expect, test, type Page } from './fixtures'
import { line, mark, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const bodyColors = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.body)
    return [s.backgroundColor, s.color]
  })

test('light tokens', async ({ page }) => {
  await page.goto('/')
  expect(await bodyColors(page)).toEqual(['rgb(243, 245, 247)', 'rgb(28, 39, 51)'])
})

test('dark tokens', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  expect(await bodyColors(page)).toEqual(['rgb(18, 23, 29)', 'rgb(230, 234, 238)'])
})

test('fonts', async ({ page }) => {
  await page.goto('/learn/basics/maps')
  expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(/^"IBM Plex Sans KR"/)
  const code = page.getByTestId('code-view').first().locator('code').first()
  expect(await code.evaluate((e) => getComputedStyle(e).fontFamily)).toMatch(/^"IBM Plex Mono"/)
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready
      return document.fonts.check('16px "IBM Plex Sans KR"', '가')
    }),
  ).toBe(true)
})

test('line states use the pen colors', async ({ page }) => {
  await page.goto('/learn/basics/maps?step=4')
  await mark(page, 18, '안쪽 맵이 nil이라 panic')
  const marker = () => line(page, 18).evaluate((e) => getComputedStyle(e, '::before').backgroundColor)
  expect(await marker()).toBe('rgb(255, 224, 102)')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(221, 243, 234)')
})
