import { expect, test } from './fixtures'
import { line, openReview, step, unlock } from './review-helpers'

test.use({ locale: 'ko-KR' })

const MODEL_INSTRUCTION = '먼저 만들고 나서 횟수를 올려 줘'

test('answer key is not in the page before submit', async ({ page }) => {
  await openReview(page)
  expect(await page.content()).not.toContain('actions, ok := counts[e.User]')
  expect(await page.content()).not.toContain(MODEL_INSTRUCTION)
})

test('shows issue count and grades a correct mark', async ({ page }) => {
  await openReview(page)
  await expect(step(page).getByText('요청과 어긋난 곳 1개')).toBeVisible()
  await unlock(page)
  await line(page, 18).click()
  await step(page).getByLabel('18번 줄 지시').fill('안쪽 map을 만들지 않아 nil map에 쓴다')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  // 해설 카드의 함정 이름 (도감 알림에도 이름이 나오므로 해설 쪽으로 좁힌다)
  await expect(step(page).getByText(/^nil map에 쓰기 main\.go:18$/)).toBeVisible()
  await expect(step(page).getByText('안쪽 map은 아무도 만들지 않는다')).toBeVisible()
  await expect(step(page).getByRole('button', { name: '제출' })).toBeHidden()
})

test('wrong mark is marked and answer lines are revealed', async ({ page }) => {
  await openReview(page)
  await unlock(page)
  await line(page, 5).click()
  await step(page).getByLabel('5번 줄 지시').fill('import가 이상하다')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(line(page, 5)).toHaveAttribute('data-state', 'wrong')
  await expect(line(page, 18)).toHaveAttribute('data-state', 'answer')
  // 틀려도 어떻게 시키면 됐는지는 보여 준다.
  await expect(step(page).locator('[data-model-instruction]')).toContainText(MODEL_INSTRUCTION)
  // 요청과 질문 아래에 생기지만 스크롤하지 않아도 보인다.
  await expect(step(page).locator('[data-model-instruction]')).toBeInViewport({ ratio: 1 })
})

test('submit asks for every missing reason', async ({ page }) => {
  await openReview(page)
  await unlock(page)
  await line(page, 18).click()
  await line(page, 16).click()
  await step(page).getByLabel('18번 줄 지시').fill('nil map')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(step(page).getByLabel('16번 줄 지시')).toBeFocused()
  await expect(step(page).getByText('AI에게 보낼 지시를 한 줄 써 주세요')).toHaveCount(1)
  await step(page).getByLabel('16번 줄 지시').fill('여기도')
  await step(page).getByRole('button', { name: '제출' }).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
})

test('clicking a marked line removes the mark', async ({ page }) => {
  await openReview(page)
  await unlock(page)
  await line(page, 18).click()
  await expect(step(page).getByLabel('18번 줄 지시')).toBeVisible()
  await line(page, 18).click()
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveCount(0)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'none')
})
