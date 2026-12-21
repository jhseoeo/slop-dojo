// DESIGN.md 토큰이 화면에 적용됐는지 (색, 글꼴, 줄 상태).
import { expect, test, type Page } from './fixtures'
import { line, mark, submit, summary } from './review-helpers'

test.use({ locale: 'ko-KR' })

const bodyColors = (page: Page) =>
  page.evaluate(() => {
    const s = getComputedStyle(document.body)
    return [s.backgroundColor, s.color]
  })

// 어두운 테마 하나만 둔다 (DESIGN.md Colors): OS가 밝은 테마여도 같은 색이다.
test('night tokens regardless of OS scheme', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.goto('/')
    expect(await bodyColors(page)).toEqual(['rgb(21, 23, 27)', 'rgb(236, 234, 228)'])
  }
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
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  const marker = () => line(page, 18).evaluate((e) => getComputedStyle(e, '::before').backgroundColor)
  expect(await marker()).toBe('rgb(74, 65, 32)') // highlighter-tint
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(22, 54, 40)') // jade-tint
})

test('code line focus ring stays inside the line', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=4')
  // 줄은 무엇을 하는 코드인지 고른 뒤에 버튼이 된다. 키보드로 골라야 뒤이은 focus()에 :focus-visible이 붙는다.
  await summary(page).getByRole('button', { name: /중첩 map으로 돌려준다/ }).focus()
  await page.keyboard.press('Enter')
  await expect(line(page, 18)).toHaveAttribute('aria-pressed', 'false')
  await line(page, 18).focus()
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e).outlineOffset)).toBe('-2px')
})

test('reduced motion turns off transitions too', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/learn/go')
  const link = page.getByRole('link', { name: /map/ }).first()
  expect(await link.evaluate((e) => getComputedStyle(e).transitionDuration)).toBe('0s')
})

test('utilities on a component class win', async ({ page }) => {
  await page.goto('/learn/go')
  // .btn은 @layer components에 있어서 같이 붙인 유틸리티(text-xs)가 이긴다.
  const size = await page.evaluate(() => {
    const b = document.createElement('button')
    b.className = 'btn text-xs'
    document.body.append(b)
    return getComputedStyle(b).fontSize
  })
  expect(size).toBe('12px')
})
