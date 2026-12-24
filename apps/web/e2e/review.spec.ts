import { expect, test } from './fixtures'
import { line, mark, openReview, resubmit, reveal, step, submit, unlock } from './review-helpers'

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
  await step(page).getByRole('button', { name: '제출', exact: true }).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  // 해설 카드의 함정 이름 (도감 알림에도 이름이 나오므로 해설 쪽으로 좁힌다)
  await expect(step(page).getByText(/^nil map에 쓰기 main\.go:18$/)).toBeVisible()
  await expect(step(page).getByText('안쪽 map은 아무도 만들지 않는다')).toBeVisible()
  await expect(step(page).getByRole('button', { name: '제출', exact: true })).toBeHidden()
})

test('wrong line: no answer until asked for, then the answer lines are revealed', async ({ page }) => {
  await openReview(page)
  await mark(page, 5, 'import가 이상하다')
  await submit(page)
  await expect(line(page, 5)).toHaveAttribute('data-state', 'wrong')
  await expect(line(page, 5).locator('[data-note]')).toHaveText('줄 틀림')
  await expect(step(page).locator('[data-hint="wrongLine"]')).toBeVisible()
  await expect(step(page).getByLabel('5번 줄 지시')).toBeDisabled()
  await expect(step(page).locator('[data-rewrite]')).toContainText('아직 못 찾은 곳 1개')
  await expect(step(page).locator('[data-rewrite]')).toBeInViewport({ ratio: 1 })
  // 정답은 화면에도 페이지에도 없다.
  await expect(line(page, 18)).toHaveAttribute('data-state', 'none')
  expect(await page.content()).not.toContain(MODEL_INSTRUCTION)

  await reveal(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'answer')
  await expect(step(page).locator('[data-model-instruction]')).toContainText(MODEL_INSTRUCTION)
  // 요청과 질문 아래에 생기지만 스크롤하지 않아도 보인다.
  await expect(step(page).locator('[data-model-instruction]')).toBeInViewport({ ratio: 1 })
  // 답을 본 뒤에는 다시 낼 수 없다.
  await expect(step(page).locator('[data-rewrite]')).toHaveCount(0)
})

test('wrong line, then the right one', async ({ page }) => {
  await openReview(page)
  await mark(page, 5, 'import가 이상하다')
  await submit(page)
  await expect(line(page, 5)).toHaveAttribute('data-state', 'wrong') // 채점이 끝난 뒤에야 누를 수 있다
  await line(page, 5).click() // 틀린 표시는 지울 수 있다
  await expect(line(page, 5)).toHaveAttribute('data-state', 'none')
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await resubmit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).locator('[data-model-instruction]')).toContainText(MODEL_INSTRUCTION)
})

test('right line, wrong instruction: rewrite in place, wrong again, then right', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[wrong] 락을 걸어 줘')
  await submit(page)
  const input = step(page).getByLabel('18번 줄 지시')
  const again = step(page).getByRole('button', { name: '다시 제출' })
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  // 줄은 맞고 지시만 틀렸다. 낭독기는 줄 버튼에서 두 판정을, 지시 칸에서 할 일을 읽는다.
  await expect(line(page, 18)).toHaveAccessibleName(/줄 맞음 지시 틀림$/)
  await expect(input).toHaveAccessibleDescription('고른 줄은 그대로 두고 지시만 고쳐 써 보세요. 코드가 어긋난 이유는 이 줄과 이어진 다른 줄에 있을 수도 있어요.')
  await expect(step(page).locator('[data-rewrite]')).toContainText('지시를 고쳐 쓸 곳 1개')
  await expect(step(page).locator('[data-rewrite]')).toContainText('첫 답 그대로예요')
  await expect(input).toHaveValue('[wrong] 락을 걸어 줘')
  await expect(again).toBeDisabled() // 고친 것이 없다
  expect(await page.content()).not.toContain(MODEL_INSTRUCTION)
  // 노란 버튼은 다시 제출 하나다.
  await expect(page.getByRole('button', { name: '다음' })).not.toHaveClass(/btn-primary/)

  await input.fill('[wrong] 여전히 틀림')
  await resubmit(page)
  await expect(again).toBeDisabled()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  expect(await page.content()).not.toContain(MODEL_INSTRUCTION)

  await input.fill('안쪽 map이 없으면 먼저 만들어 줘')
  await resubmit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).locator('[data-model-instruction]')).toContainText(MODEL_INSTRUCTION)
  await expect(step(page).getByText('다 맞혔어요. 도감에 적힌 횟수와 복습 날짜는 첫 답 그대로예요.')).toBeVisible()
  await expect(step(page).locator('[data-learned]')).toHaveCount(0)
  await expect(page.getByRole('button', { name: '다음' })).toHaveClass(/btn-primary/)
  await expect(page.locator('[data-combo]')).toHaveCount(0) // 첫 답이 틀려서 끊긴 채다

  // 마친 화면은 첫 답을 적고, 다시 써서 맞힌 것도 알린다.
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.locator('[data-recap] li').filter({ hasText: '코드 리뷰' })).toContainText('틀림, 다시 써서 맞음')
  // 도감에도 들어가지 않는다.
  await page.goto('/dex/go')
  await expect(page.locator('[data-pitfall="zero-value"]')).toHaveAttribute('data-state', 'locked')
})

test('submit asks for every missing reason', async ({ page }) => {
  await openReview(page)
  await unlock(page)
  await line(page, 18).click()
  await line(page, 16).click()
  await step(page).getByLabel('18번 줄 지시').fill('nil map')
  await step(page).getByRole('button', { name: '제출', exact: true }).click()
  await expect(step(page).getByLabel('16번 줄 지시')).toBeFocused()
  await expect(step(page).getByText('AI에게 보낼 지시를 한 줄 써 주세요')).toHaveCount(1)
  await step(page).getByLabel('16번 줄 지시').fill('여기도')
  await step(page).getByRole('button', { name: '제출', exact: true }).click()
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
