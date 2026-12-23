// 리뷰 지시 칸이 표시한 줄 바로 밑에 열린다 (DESIGN.md Layout).
import { expect, test, type Page } from './fixtures'
import { line, mark, reveal, step, submit, unlock } from './review-helpers'

test.use({ locale: 'ko-KR' })

const item = (page: Page, n: number) => step(page).locator(`[data-rail-item="${n}"]`)
const box = async (l: ReturnType<Page['locator']>) => (await l.boundingBox())!

async function open(page: Page) {
  await page.goto('/learn/go/basics/maps?step=4')
  await page.evaluate(() => document.fonts.ready)
  await unlock(page)
}

test('instruction box opens right under its line, inside the code panel', async ({ page }) => {
  await open(page)
  await mark(page, 18, '안쪽 map이 nil')
  const code = await box(step(page).locator('[data-code-column]').getByTestId('code-view'))
  const it = await box(item(page, 18))
  const ln = await box(line(page, 18))
  expect(it.y).toBeGreaterThanOrEqual(ln.y + ln.height - 1)
  expect(it.y - (ln.y + ln.height)).toBeLessThanOrEqual(8)
  expect(it.x).toBeGreaterThanOrEqual(code.x)
  expect(it.x + it.width).toBeLessThanOrEqual(code.x + code.width)
})

test('adjacent marks keep code order', async ({ page }) => {
  await open(page)
  await line(page, 17).click()
  await line(page, 18).click()
  const a = await box(item(page, 17))
  expect((await box(line(page, 18))).y).toBeGreaterThanOrEqual(a.y + a.height)
})

test('nothing marked: one hint line above the code, no empty column', async ({ page }) => {
  await open(page)
  await expect(step(page).getByText('줄을 누르면 그 줄 옆에 AI에게 보낼 지시 칸이 생겨요.')).toHaveCount(0)
  await expect(step(page).getByText('줄을 누르면 그 줄 밑에 AI에게 보낼 지시 칸이 열려요.')).toBeVisible()
})

test('feedback after grading stays under its own line', async ({ page }) => {
  await open(page)
  await mark(page, 17, '[partial] 여기서')
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(item(page, 18).locator('[data-feedback]')).toBeVisible()
  const a = await box(item(page, 17))
  expect((await box(line(page, 18))).y).toBeGreaterThanOrEqual(a.y + a.height)
})

test('caught line gets a stamp, missed line a note', async ({ page }) => {
  await open(page)
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(line(page, 18).locator('[data-note]')).toHaveText('맞음')
})

test('missed answer line is labelled', async ({ page }) => {
  await open(page)
  await mark(page, 5, 'import가 이상하다')
  await submit(page)
  await reveal(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'answer')
  await expect(line(page, 18).locator('[data-note]')).toHaveText('놓침')
})

test('highlighter strokes in, and not with reduced motion', async ({ page }) => {
  await open(page)
  await line(page, 18).click()
  expect(await line(page, 18).evaluate((e) => getComputedStyle(e, '::before').animationName)).toBe('stroke')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await line(page, 17).click()
  expect(await line(page, 17).evaluate((e) => getComputedStyle(e, '::before').animationName)).toBe('none')
})
