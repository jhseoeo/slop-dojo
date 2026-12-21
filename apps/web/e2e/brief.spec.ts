// 조건 쓰기 (설계 구조·지시 4.2). maps 회차 5단계. e2e는 가짜 채점기(PROLANG_GRADER=fake): i번째 줄의 [ok]/[partial]이 조건 i의 판정이다.
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR' })

const step = (page: Page) => page.locator('[data-step="brief.nil-map-write.001"]')
const lineInput = (page: Page, n: number) => step(page).getByLabel(`조건 ${n}`, { exact: true })
const ZERO_VALUE_EXPLANATION = '안쪽 map을 만들지 않으면 nil map에 써서 panic이 난다.'

async function open(page: Page) {
  await page.goto('/learn/go/basics/maps?step=5')
  await expect(page.getByText('5 / 5')).toBeVisible()
  await expect(step(page).getByRole('heading', { name: 'AI에게 맡기기 전에' })).toBeVisible()
}

test('the answer key is not in the page before grading', async ({ page }) => {
  await open(page)
  await expect(step(page).locator('[data-request]')).toContainText('사용자별로 동작 횟수를 세고')
  const html = await page.content()
  expect(html).not.toContain(ZERO_VALUE_EXPLANATION)
  expect(html).not.toContain('처음 보는 사용자의 안쪽 map을 만들어 쓰기')
  await expect(step(page).locator('[data-condition]')).toHaveCount(0)
})

test('empty submit asks for at least one line', async ({ page }) => {
  await open(page)
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(step(page).getByRole('alert')).toHaveText('조건을 한 줄 이상 써 주세요')
  await expect(lineInput(page, 1)).toBeFocused()
  await expect(step(page).locator('[data-condition]')).toHaveCount(0)
})

test('graded conditions show verdicts and explanations', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('[ok] 처음 보는 사용자면 안쪽 map을 make로 만들어 줘')
  await lineInput(page, 2).fill('[partial] slice 조심해 줘')
  await step(page).getByRole('button', { name: '제출' }).click()
  const conditions = step(page).locator('[data-condition]')
  await expect(conditions).toHaveCount(2)
  await expect(conditions.nth(0)).toHaveAttribute('data-verdict', 'covered')
  await expect(conditions.nth(1)).toHaveAttribute('data-verdict', 'partial')
  await expect(conditions.nth(0)).toContainText('맞음')
  await expect(conditions.nth(0)).toContainText('처음 보는 사용자의 안쪽 map을 만들어 쓰기')
  await expect(conditions.nth(0)).toContainText(ZERO_VALUE_EXPLANATION)
  await expect(conditions.nth(1)).toContainText('거의')
  await expect(conditions.nth(1)).toContainText('잘라 낸 slice는 원래 배열을 공유해')
  await expect(lineInput(page, 1)).toBeDisabled()
  await expect(step(page).getByRole('button', { name: '제출' })).toHaveCount(0)
})

test('a missed condition is marked missed', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('[ok] 안쪽 map을 만들어 줘')
  await step(page).getByRole('button', { name: '제출' }).click()
  const conditions = step(page).locator('[data-condition]')
  await expect(conditions.nth(1)).toHaveAttribute('data-verdict', 'missed')
  await expect(conditions.nth(1)).toContainText('놓침')
})

test('finishing the brief step finishes the round', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\?step=6$/)
})
