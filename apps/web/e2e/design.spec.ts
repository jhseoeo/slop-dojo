// DESIGN.md 토큰이 화면에 적용됐는지 (색, 글꼴, 줄 상태).
import { expect, test, type Page } from './fixtures'
import { line, mark, submit, summary, unlock } from './review-helpers'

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
  await page.goto('/learn/go/basics/maps')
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
  await page.goto('/learn/go/basics/maps?step=4')
  await mark(page, 18, '안쪽 맵이 nil이라 panic')
  const marker = () => line(page, 18).evaluate((e) => getComputedStyle(e, '::before').backgroundColor)
  expect(await marker()).toBe('rgb(255, 224, 102)')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(221, 243, 234)')
})

test('code line focus ring stays inside the line', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=4')
  // 줄은 무엇을 하는 코드인지 고른 뒤에 버튼이 된다. 키보드로 골라야 뒤이은 focus()에 :focus-visible이 붙는다.
  await summary(page).getByRole('button', { name: /중첩 맵으로 돌려준다/ }).focus()
  await page.keyboard.press('Enter')
  await expect(line(page, 18)).toHaveAttribute('aria-pressed', 'false')
  await line(page, 18).focus()
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e).outlineOffset)).toBe('-2px')
})

test('reduced motion turns off transitions too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/learn/go')
  const link = page.getByRole('link', { name: /맵/ }).first()
  expect(await link.evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s')
})

test('utilities on a component class win (small remove button)', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=4')
  await unlock(page)
  await line(page, 18).click()
  const remove = page.locator('[data-rail-item="18"]').getByRole('button', { name: '지우기' })
  expect(await remove.evaluate((e) => getComputedStyle(e).fontSize)).toBe('12px')
})
