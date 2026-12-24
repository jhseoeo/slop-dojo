// 끝 화면의 줄에서 문제로 돌아가기. 회차 maps: 1 카드, 2 퀴즈, 3 쓰기, 4 리뷰, 5 조건 쓰기.
import { expect, test, type Page } from './fixtures'
import { line, mark, openReview, resubmit, reveal, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const REVIEW = 'review.nil-map-write.001'
// 한 줄 칸에는 다 들어가지 않는 답
const LONG = `[wrong] ${'여러 곳에서 동시에 불러도 괜찮도록 이 줄 앞에서 락을 걸고 끝나면 풀어 줘. '.repeat(3)}`.trim()
const row = (page: Page, id: string) => page.locator(`[data-recap-id="${id}"]`)
const button = (page: Page, id: string) => row(page, id).getByRole('button')
const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true }).click()
const back = (page: Page) => page.getByRole('button', { name: '끝 화면으로' })

test('a row reopens the first answer, by keyboard, without grading or saving anything', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, LONG)
  await submit(page)
  await step(page).getByLabel('18번 줄 지시').fill('안쪽 map이 없으면 먼저 만들어 줘')
  await resubmit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await next(page)
  await next(page)

  await expect(row(page, REVIEW).locator('[data-recap-label]')).not.toBeEmpty()
  await expect(row(page, REVIEW).locator('[data-recap-topic]')).toHaveText(/^코드 리뷰.+/)
  await expect(row(page, REVIEW).locator('[data-recap-result]')).toHaveText('틀림, 다시 써서 맞음')
  const url = page.url()
  const posts: string[] = []
  page.on('request', (r) => r.method() === 'POST' && posts.push(r.url()))

  await button(page, REVIEW).focus()
  await page.keyboard.press('Enter')
  await expect(step(page)).toBeFocused()
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveValue(LONG)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  await expect(step(page).locator('[data-model-instruction]')).toBeInViewport()
  await expect(step(page).getByLabel('18번 줄 지시')).toBeInViewport({ ratio: 1 })
  expect(await step(page).getByLabel('18번 줄 지시').evaluate((e) => e.scrollHeight <= e.clientHeight && e.clientHeight > 40)).toBe(true) // 잘리지 않는다
  await expect(step(page).getByRole('button', { name: /제출/ })).toHaveCount(0)
  await expect(page.getByText('처음 낸 답이에요.', { exact: false })).toBeVisible()
  await expect(page.getByRole('button', { name: '다음', exact: true })).toHaveCount(0)
  await expect(back(page)).toHaveClass(/btn-primary/)
  await back(page).focus()
  await page.keyboard.press('Enter')
  await expect(button(page, REVIEW)).toBeFocused()
  expect(page.url()).toBe(url)
  expect(posts).toEqual([])

  // 새로고침한 뒤에도 같은 답이 열린다.
  await page.reload()
  await button(page, REVIEW).click()
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveValue(LONG)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  await expect(step(page).locator('[data-feedback]')).not.toBeEmpty()
})

test('an unopened problem hides its topic and goes back to solving', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[wrong] 락을 걸어 줘')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  await next(page)
  await next(page)
  await expect(row(page, REVIEW).locator('[data-recap-topic]')).toHaveText('코드 리뷰')
  await expect(row(page, 'brief.nil-map-write.001').locator('[data-recap-topic]')).toHaveText('조건 쓰기')
  await expect(row(page, REVIEW)).toContainText('풀러 가기')
  await button(page, REVIEW).click()
  // 내던 답이 그대로 있고 이어서 고칠 수 있다.
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveValue('[wrong] 락을 걸어 줘')
  await expect(step(page).getByRole('button', { name: '다시 제출' })).toBeVisible()
  await reveal(page)
  await expect(step(page).locator('[data-model-instruction]')).toBeVisible()
  await back(page).click()
  await expect(row(page, REVIEW)).toContainText('다시 보기')
  await expect(row(page, REVIEW).locator('[data-recap-topic]')).toHaveText(/^코드 리뷰.+/)
})

test('quiz and brief answers come back after a reload', async ({ page }) => {
  await page.goto('/learn/go/basics/maps')
  await next(page)
  const quiz = page.locator('[data-step="quiz.maps.001"]')
  await quiz.getByRole('button', { name: '2 0 false 0 false' }).click()
  await expect(quiz.getByText('틀림', { exact: true })).toBeVisible()
  for (let i = 0; i < 3; i++) await next(page)
  const brief = page.locator('[data-step="brief.nil-map-write.001"]')
  await brief.getByLabel('조건 1', { exact: true }).fill('[partial] 안쪽 map 조심')
  await brief.getByRole('button', { name: '제출', exact: true }).click()
  await brief.getByRole('button', { name: '답 보기' }).click()
  await expect(brief.locator('[data-condition]')).toHaveCount(2)
  await next(page)
  await page.reload()

  await button(page, 'quiz.maps.001').click()
  await expect(quiz.getByRole('button', { name: '2 0 false 0 false' })).toContainText('내 답')
  await expect(quiz.getByText('틀림', { exact: true })).toBeVisible()
  await back(page).click()
  await button(page, 'brief.nil-map-write.001').click()
  await expect(brief.getByLabel('조건 1', { exact: true })).toHaveValue('[partial] 안쪽 map 조심')
  await expect(brief.locator('[data-condition]').nth(0)).toHaveAttribute('data-verdict', 'partial')
  await expect(brief.locator('[data-condition]').nth(0)).toContainText('fake partial')
  await expect(brief.locator('[data-condition]').nth(1)).toHaveAttribute('data-verdict', 'missed')
})

test('nothing answered: every row still leads back to its problem, and no topic is in the page', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=6')
  await expect(page.locator('[data-recap] li')).toHaveCount(4)
  await expect(page.locator('[data-recap] li').filter({ hasText: '풀러 가기' })).toHaveCount(4)
  await button(page, 'quiz.maps.001').click()
  await expect(page.locator('[data-step="quiz.maps.001"]')).toBeVisible()
  await expect(back(page)).not.toHaveClass(/btn-primary/)
})
