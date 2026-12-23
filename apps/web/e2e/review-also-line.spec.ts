// 정답 줄(18) 밖이지만 맞는 지시를 적을 만하다고 콘텐츠에 적어 둔 줄(20, alsoLines)에 쓴 답.
import { expect, test } from './fixtures'
import { line, mark, openReview, resubmit, reveal, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const also = '20번 줄에 적은 지시도 이곳을 고치라는 말로 보고 채점했어요.'

test('is right, opens the answer, and nothing is called missed', async ({ page }) => {
  await openReview(page)
  await mark(page, 20, '안쪽 map을 먼저 만들어 줘')
  await submit(page)
  await expect(line(page, 20)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).locator('[data-model-instruction]')).toBeVisible()
  await expect(step(page).getByText('놓침', { exact: true })).toHaveCount(0)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'none')
  // 해설은 18번 줄을 말하는데 맞음은 20번 줄에 있으니 둘을 잇는 말이 있어야 한다.
  await expect(step(page).locator('[data-also-line]')).toHaveText(also)
})

test('with the key line too, the second one is already caught', async ({ page }) => {
  await openReview(page)
  await mark(page, 20, '안쪽 map을 먼저 만들어 줘')
  await mark(page, 18, '안쪽 map을 먼저 만들어 줘')
  await submit(page)
  await expect(line(page, 20)).toHaveAttribute('data-state', 'correct')
  await expect(line(page, 18)).toHaveAttribute('data-state', 'neutral')
  await expect(step(page).getByText('이미 잡은 곳', { exact: true })).toBeVisible()
  await expect(step(page).locator('[data-also-line]')).toHaveText(also)
})

test('a wrong instruction there is to be rewritten, not moved', async ({ page }) => {
  await openReview(page)
  await mark(page, 20, '[wrong] 정렬해 줘')
  await submit(page)
  await expect(step(page).locator('[data-hint="rightLine"]')).toBeVisible()
  // 답을 열기 전에는 정답 줄을 알려 주지 않는다.
  await expect(step(page).locator('[data-also-line]')).toHaveCount(0)
  await step(page).getByLabel('20번 줄 지시').fill('안쪽 map을 먼저 만들어 줘')
  await resubmit(page)
  await expect(line(page, 20)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).getByText('놓침', { exact: true })).toHaveCount(0)
})

test('any other line is still the wrong place', async ({ page }) => {
  await openReview(page)
  await mark(page, 19, '안쪽 map을 먼저 만들어 줘')
  await submit(page)
  await expect(line(page, 19)).toHaveAttribute('data-state', 'wrong')
  await expect(step(page).locator('[data-hint="wrongLine"]')).toBeVisible()
  await reveal(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'answer')
  await expect(step(page).locator('[data-also-line]')).toHaveCount(0)
})
