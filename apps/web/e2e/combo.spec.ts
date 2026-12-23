// 콤보와 정답 순간의 손맛 (설계 3.8). 회차 maps: 1 카드, 2 퀴즈, 3 쓰기, 4 리뷰, 5 조건 쓰기.
// 리뷰에서는 "무엇을 하나"(mark()가 정답을 고른다)와 줄 채점이 각각 콤보에 들어간다.
import { expect, test, type Page } from './fixtures'
import { line, mark, step as reviewStep, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const quiz = (page: Page) => page.locator('[data-step="quiz.maps.001"]')
const combo = (page: Page) => page.locator('[data-combo]')

// 답한 문제는 ?step으로 다시 열면 답이 열린 채라 레슨을 처음부터 연다.
async function quizAnswer(page: Page, right: boolean) {
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '다음' }).click()
  await quiz(page)
    .getByRole('button', { name: right ? '3 0 true 0 false' : '2 0 false 0 false' })
    .click()
  await expect(quiz(page).getByText(right ? '맞음' : '틀림', { exact: true })).toBeVisible()
}

async function toReview(page: Page) {
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('4 / 5')).toBeVisible()
}

test('combo grows on consecutive correct answers and resets on wrong', async ({ page }) => {
  await quizAnswer(page, true)
  await expect(combo(page)).toHaveCount(0) // 콤보 1은 보이지 않는다
  await toReview(page)
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(combo(page)).toHaveText('연속 3') // 퀴즈, 무엇을 하나, 리뷰
  await quizAnswer(page, false) // 다시 열어도 콤보는 남아 있다가 오답에 끊긴다
  await expect(combo(page)).toHaveCount(0)
})

test('combo survives reload and partial keeps it', async ({ page }) => {
  await quizAnswer(page, true)
  await quizAnswer(page, true)
  await expect(combo(page)).toHaveText('연속 2')
  await page.reload()
  await expect(combo(page)).toHaveText('연속 2')
  await toReview(page)
  await mark(page, 18, '[partial] 여기서 panic') // 무엇을 하나 정답으로 ×3
  await submit(page)
  await expect(reviewStep(page).getByRole('status')).toBeVisible()
  await expect(combo(page)).toHaveText('연속 3')
})

async function catchLine(page: Page) {
  await page.goto('/learn/go/basics/maps?step=4')
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  return line(page, 18).evaluate((e) => getComputedStyle(e).animationName)
}

test('a caught line flashes', async ({ page }) => {
  expect(await catchLine(page)).toBe('catch')
})

test('animations are off with reduced motion', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  expect(await catchLine(page)).toBe('none')
})
