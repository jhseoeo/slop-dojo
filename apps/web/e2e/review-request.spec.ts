// 리뷰 화면 위쪽: 요청, "이 코드는 무엇을 하나", 보이는 테스트 (설계 구조·지시 4.1).
import { expect, test, type Page } from './fixtures'
import { line, mark, step, submit, summary } from './review-helpers'

test.use({ locale: 'ko-KR' })

const combo = (page: Page) => page.locator('[data-combo]')
const RIGHT = /중첩 map으로 돌려준다/
const WRONG = /가장 많이 한 동작/

async function open(page: Page) {
  await page.goto('/learn/go/basics/maps?step=4')
  await expect(page.getByText('4 / 5')).toBeVisible()
}

test('shows the request and counts', async ({ page }) => {
  await open(page)
  const request = step(page).locator('[data-request]')
  await expect(request).toContainText('함수 만들어 줘')
  await expect(request).toContainText('사용자별로 동작이 몇 번 일어났는지 세어 주는 함수')
  await expect(step(page).getByText('요청과 어긋난 곳 1개')).toBeVisible()
  await expect(step(page).getByText(/고칠 만한 곳/)).toHaveCount(0)
  await expect(summary(page).getByText('이 코드는 무엇을 하나요?')).toBeVisible()
})

test('what was asked comes before the notes about the code', async ({ page }) => {
  await open(page)
  const y = async (text: RegExp) => (await step(page).locator('[data-task-column]').getByText(text).first().boundingBox())!.y
  const at = [await y(/AI에게 시켜서 받았다/), await y(/함수 만들어 줘/), await y(/^코드 설명$/), await y(/빈 map을 만든다/), await y(/^이 코드는 무엇을 하나요/)]
  expect(at).toEqual([...at].sort((a, b) => a - b))
})

test('lines are locked until the summary is answered', async ({ page }) => {
  await open(page)
  await expect(step(page).getByText('오른쪽 질문 이 코드는 무엇을 하나요?에 먼저 답하면 줄을 누를 수 있어요.')).toBeVisible()
  await line(page, 18).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'none')
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveCount(0)

  // 틀려도 진행은 막지 않는다: 정답과 해설을 보여 주고 줄 표시를 연다.
  await summary(page).getByRole('button', { name: WRONG }).click()
  await expect(summary(page).getByRole('button', { name: WRONG })).toHaveAttribute('data-result', 'wrong')
  await expect(summary(page).getByRole('button', { name: RIGHT })).toHaveAttribute('data-result', 'answer')
  await expect(summary(page).getByText('틀림', { exact: true })).toBeVisible()
  await expect(summary(page).getByText('countActions는 사용자와 동작을 키로 하는 중첩 map에')).toBeVisible()
  await expect(step(page).getByText('오른쪽 질문 이 코드는 무엇을 하나요?에 먼저 답하면 줄을 누를 수 있어요.')).toHaveCount(0)

  await line(page, 18).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'selected')
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveAttribute('placeholder', '예: 결과가 없으면 nil 말고 빈 목록을 돌려줘')
})

// 요청이 길거나 화면이 낮으면 질문이 스크롤 아래에 있다. 코드 위 안내의 질문 이름을 누르면 그리로 간다.
test('the hint above the code leads to the question', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 480 })
  await open(page)
  const link = step(page).locator('[data-code-column]').getByRole('button', { name: '이 코드는 무엇을 하나요?' })
  await expect(summary(page).getByRole('button', { name: RIGHT })).not.toBeInViewport()
  await link.click()
  await expect(summary(page)).toBeFocused()
  await expect(summary(page).getByRole('button', { name: WRONG })).toBeInViewport()

  // 키보드로도 간다. Enter를 한 번 더 눌러도 보기가 골라지지 않고, Tab을 누르면 첫 보기다.
  await page.reload()
  await link.focus()
  await page.keyboard.press('Enter')
  await expect(summary(page)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(summary(page).locator('[data-result="correct"], [data-result="wrong"]')).toHaveCount(0)
  await page.keyboard.press('Tab')
  await expect(summary(page).getByRole('button').first()).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(link).toHaveCount(0)
})

test('the visible tests can be read, before and after grading', async ({ page }) => {
  await open(page)
  const code = step(page).locator('[data-test-code]')
  await expect(code.getByText('TestCountActionsEmpty')).toBeHidden()
  await step(page).getByRole('button', { name: '보이는 테스트', exact: true }).click()
  await expect(code.getByText('TestCountActionsEmpty')).toBeInViewport()
  await expect(code.locator('summary')).toBeFocused()
  await expect(code.locator('button')).toHaveCount(0) // 테스트의 줄은 표시할 수 없다
  await summary(page).getByRole('button', { name: RIGHT }).click()
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(code.getByText('TestCountActionsEmpty')).toBeAttached() // 해설이 이 테스트를 말한다
})

test('reload locks the lines again', async ({ page }) => {
  await open(page)
  await summary(page).getByRole('button', { name: RIGHT }).click()
  await expect(summary(page).getByRole('button', { name: RIGHT })).toHaveAttribute('data-result', 'correct')
  await page.reload()
  await expect(summary(page).getByRole('button', { name: RIGHT })).toHaveAttribute('data-result', 'none')
  await expect(step(page).getByText('오른쪽 질문 이 코드는 무엇을 하나요?에 먼저 답하면 줄을 누를 수 있어요.')).toBeVisible()
  await line(page, 18).click()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'none')
})

test('code in a summary choice renders as code, not backticks', async ({ page }) => {
  await open(page)
  const choice = summary(page).getByRole('button', { name: '이벤트를 User 이름순으로 정렬해 slice로 돌려준다.' })
  await expect(choice.locator('code')).toHaveText('User')
})

test('summary answer feeds the combo', async ({ page }) => {
  await open(page)
  await summary(page).getByRole('button', { name: RIGHT }).click()
  await expect(summary(page).getByText('맞음', { exact: true })).toBeVisible()
  await expect(combo(page)).toHaveCount(0) // 콤보 1은 보이지 않는다
  await mark(page, 18, '안쪽 map이 nil이라 panic')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(combo(page)).toHaveText('연속 2')
})

test('visible tests pass', async ({ page }) => {
  // 실행기(Go 툴체인)를 내려받으므로 오래 걸린다.
  test.setTimeout(240_000)
  await open(page)
  await step(page).getByRole('button', { name: '보이는 테스트 실행' }).click()
  const results = step(page).locator('[data-test-result]')
  await expect(results.first()).toBeVisible({ timeout: 200_000 })
  await expect(results).toHaveCount(1)
  await expect(results.filter({ hasNot: page.locator('[data-status="pass"]') })).toHaveCount(0)
  await expect(results).toContainText('TestCountActionsEmpty')
  await expect(step(page).getByText('테스트를 모두 통과했어요')).toBeVisible()
})

test('answer key is not in the page', async ({ page }) => {
  await open(page)
  const html = await page.content()
  expect(html).not.toMatch(/TestCountActions(?!Empty)/) // 숨은 테스트 함수 이름
  expect(html).not.toContain('횟수를 올리도록 AI에게 지시해야 한다') // 지시 요점
  expect(html).not.toContain('actions, ok := counts[e.User]') // 해설의 고친 코드
})
