// 리뷰 이유 칸이 표시한 줄 바로 옆에 붙는다 (DESIGN.md Layout).
import { expect, test, type Page } from './fixtures'
import { line, mark, step, submit, unlock } from './review-helpers'

test.use({ locale: 'ko-KR' })

const item = (page: Page, n: number) => step(page).locator(`[data-rail-item="${n}"]`)
const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!

async function open(page: Page) {
  await page.goto('/learn/go/basics/maps?step=4')
  await page.evaluate(() => document.fonts.ready)
  await unlock(page)
}

test('rail item sits beside its line', async ({ page }) => {
  await open(page)
  await mark(page, 18, '안쪽 맵이 nil')
  const code = await box(step(page).getByTestId('code-view'))
  const it = await box(item(page, 18))
  const ln = await box(line(page, 18))
  expect(it.x).toBeGreaterThanOrEqual(code.x + code.width)
  expect(Math.abs(it.y - ln.y)).toBeLessThanOrEqual(2)
  expect(Math.abs(it.width - 320)).toBeLessThanOrEqual(1)
})

test('adjacent marks stack', async ({ page }) => {
  await open(page)
  await line(page, 18).click()
  await line(page, 17).click()
  const a = await box(item(page, 17))
  const b = await box(item(page, 18))
  expect(b.y).toBeGreaterThanOrEqual(a.y + a.height)
})

test('rail grows past the code and stays reachable', async ({ page }) => {
  await open(page)
  for (const n of [32, 33, 34]) await line(page, n).click()
  const rail = step(page).locator('[data-rail]')
  const code = await box(step(page).getByTestId('code-view'))
  expect((await box(rail)).height).toBeGreaterThan(code.height)
  await item(page, 34).scrollIntoViewIfNeeded()
  await expect(item(page, 34)).toBeInViewport()
})

test('rail items never overlap after grading', async ({ page }) => {
  await open(page)
  await mark(page, 17, '[partial] 여기서')
  await mark(page, 18, '안쪽 맵이 nil이라 panic')
  await submit(page)
  await expect(item(page, 18).locator('[data-feedback]')).toBeVisible()
  await expect
    .poll(async () => {
      const a = await box(item(page, 17))
      const b = await box(item(page, 18))
      return b.y - (a.y + a.height)
    })
    .toBeGreaterThanOrEqual(0)
})

test('caught line gets a stamp, missed line a note', async ({ page }) => {
  await open(page)
  await mark(page, 18, '안쪽 맵이 nil이라 panic')
  await submit(page)
  await expect(line(page, 18).locator('[data-note]')).toHaveText('잡았다')
})

test('missed answer line is labelled', async ({ page }) => {
  await open(page)
  await mark(page, 5, 'import가 이상하다')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'answer')
  await expect(line(page, 18).locator('[data-note]')).toHaveText('놓친 곳')
})

test('highlighter strokes in, and not with reduced motion', async ({ page }) => {
  await open(page)
  await line(page, 18).click()
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e, '::before').animationName)).toBe('stroke')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await line(page, 17).click()
  expect(await line(page, 17).evaluate((e) => getComputedStyle(e, '::before').animationName)).toBe('none')
})
