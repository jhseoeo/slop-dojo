// 여러 파일에 걸친 변경 리뷰. 레슨을 끝낸 다음 날 오늘 복습에 나온다.
// 문제는 test/fixtures/content/typescript의 review.change.001: 고칠 곳은 바뀌지 않은 load.ts 4번 줄이고 sum.ts 4번 줄도 받아 준다.
// review.change.002는 코드가 같고 계산대가 금액을 숫자로 보내서 고칠 것이 없다. 001을 풀고 이레 뒤에 나온다.
import { expect, test, type Page } from './fixtures'
import { TIME_PORT } from './time-port'

test.use({ locale: 'ko-KR', viewport: { width: 1024, height: 768 } })
test.setTimeout(60_000)
test.skip(!!process.env.PROLANG_E2E_BASE_URL, 'needs the server that playwright.config.ts starts')

const ID = 'review.change.001'
const step = (page: Page) => page.locator(`[data-step="${ID}"]`)
const tab = (page: Page, file: string) => step(page).getByRole('tab', { name: new RegExp(`^${file}`) })
const panel = (page: Page, file: string) => step(page).getByRole('tabpanel', { name: new RegExp(`^${file}`) })
const line = (page: Page, file: string, n: number) => panel(page, file).locator(`[data-line="${n}"]`)
const press = (page: Page, name: string) => step(page).getByRole('button', { name, exact: true }).click()
const answerSummary = (page: Page) => press(page, '주문 수와 합계를 한 줄로 돌려준다')

test.beforeEach(async ({ page, user }) => {
  // 문제는 풀지 않고 레슨만 끝낸다. 이튿날 할 복습은 변경 리뷰 하나다.
  await page.goto('/learn/typescript/types/erased-types?step=5')
  await page.getByRole('button', { name: '다음', exact: true }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(async () => {
    await page.goto('/learn/typescript')
    await expect(page.locator('ol').getByRole('img', { name: '완료' })).toHaveCount(1, { timeout: 1000 })
    await expect(page.locator('[data-todo]').getByRole('link', { name: /복습/ })).toHaveCount(0)
  }).toPass()
  expect((await page.request.post(`http://127.0.0.1:${TIME_PORT}/?email=${encodeURIComponent(user.email)}&days=1`)).ok()).toBe(true)
  await page.goto('/learn/typescript')
  await page.locator('[data-todo]').getByRole('link', { name: '오늘 복습 1개 풀기' }).click()
  await expect(step(page)).toBeVisible()
})

test('the learner opens files one at a time and can compare what changed', async ({ page }) => {
  // 처음에는 아무 파일도 열려 있지 않다. 탭은 이름순이고 바뀐 줄 수만 말한다.
  await expect(step(page).getByRole('tab')).toHaveText(['load.ts그대로', 'main.ts+3 −1', 'order.ts그대로', 'sum.ts새 파일 +5'])
  await expect(step(page).getByRole('tabpanel')).toHaveCount(0)
  await expect(step(page)).toContainText('위에서 볼 파일을 골라 주세요.')

  await tab(page, 'main.ts').click()
  await expect(tab(page, 'main.ts')).toHaveAttribute('aria-selected', 'true')
  await expect(panel(page, 'main.ts').locator('[data-line]').filter({ hasText: '+' })).toHaveCount(3)
  await expect(panel(page, 'main.ts').locator('[data-removed]')).toHaveText(['−  return `${String(readOrders(text).length)} orders`;'])
  await tab(page, 'load.ts').click()
  await expect(step(page).getByRole('tabpanel')).toHaveCount(1)
  await expect(panel(page, 'load.ts').locator('[data-removed]')).toHaveCount(0)

  // 1024px에서도 옆으로 넘치지 않고 탭이 모두 보인다.
  const column = step(page).locator('[data-code-column]')
  expect(await column.evaluate((el) => el.scrollWidth - el.clientWidth)).toBe(0)

  // 파일이 여럿이어도 보이는 테스트가 돈다.
  await press(page, '보이는 테스트 실행')
  await expect(step(page).getByText('테스트를 모두 통과했어요')).toBeVisible({ timeout: 30_000 })
})

test('the whole answer can be given from the keyboard', async ({ page }) => {
  await answerSummary(page)
  await tab(page, 'load.ts').focus()
  // 탭에서는 지나가기만 한 파일이 열리지 않는다.
  await page.keyboard.press('ArrowRight')
  await expect(tab(page, 'main.ts')).toBeFocused()
  await expect(step(page).getByRole('tabpanel')).toHaveCount(0)
  await page.keyboard.press('Enter')
  await expect(panel(page, 'main.ts')).toBeVisible()

  // 코드 열은 Tab 한 번에 들어가고 한 번에 나온다.
  await page.keyboard.press('Tab')
  await expect(line(page, 'main.ts', 1)).toBeFocused()
  await page.keyboard.press('ArrowDown')
  await expect(line(page, 'main.ts', 2)).toBeFocused()
  await page.keyboard.press('Tab')
  await expect(step(page).locator('[data-code-column] :focus')).toHaveCount(0)
  await page.keyboard.press('Shift+Tab')
  await expect(line(page, 'main.ts', 2)).toBeFocused()

  // ←→는 옆 파일로 간다. 돌아오면 있던 줄이다.
  await page.keyboard.press('ArrowLeft')
  await expect(line(page, 'load.ts', 1)).toBeFocused()
  await page.keyboard.press('ArrowRight')
  await expect(line(page, 'main.ts', 2)).toBeFocused()
  await page.keyboard.press('ArrowLeft')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown')
  await expect(line(page, 'load.ts', 4)).toBeFocused()
  await page.keyboard.press('Enter')
  await expect(line(page, 'load.ts', 4)).toHaveAttribute('data-state', 'selected')
  await page.keyboard.press('Tab')
  while (!(await step(page).getByLabel('4번 줄 지시').evaluate((el) => el === document.activeElement))) await page.keyboard.press('Tab')
  await page.keyboard.type('[ok] 숫자로 바꿔 줘')
  await press(page, '제출')
  await expect(line(page, 'load.ts', 4)).toHaveAttribute('data-state', 'correct')
  await expect(tab(page, 'load.ts')).toContainText('맞음')
})

test('a mark in the wrong file, then the answer', async ({ page }) => {
  await tab(page, 'main.ts').click()
  // 질문에 답하기 전에는 읽기만 한다.
  await expect(line(page, 'main.ts', 4)).not.toHaveJSProperty('tagName', 'BUTTON')
  await answerSummary(page)
  // 고칠 줄과 번호만 같은 다른 파일의 줄이다.
  await line(page, 'main.ts', 4).click()
  await tab(page, 'order.ts').click()
  await expect(tab(page, 'main.ts')).toContainText('표시 1')
  // 빈 지시가 다른 파일에 있으면 그 파일을 열고 칸으로 옮긴다.
  await press(page, '제출')
  await expect(panel(page, 'main.ts')).toBeVisible()
  await expect(step(page).getByLabel('4번 줄 지시')).toBeFocused()
  await step(page).getByLabel('4번 줄 지시').fill('숫자로 바꿔 줘')
  await press(page, '제출')
  await expect(line(page, 'main.ts', 4)).toHaveAttribute('data-state', 'wrong')
  await expect(step(page)).toContainText('다른 줄이나 다른 파일을 찾아보세요.')
  await expect(tab(page, 'main.ts')).toContainText('줄 틀림')
  await expect(step(page)).toContainText('아직 못 찾은 곳 1개')
  await expect(tab(page, 'load.ts')).not.toContainText('놓침')

  // 답을 열면 놓친 파일로 간다. 해설의 파일과 줄을 눌러도 간다.
  await press(page, '답 보기')
  await expect(tab(page, 'load.ts')).toContainText('놓침')
  await expect(line(page, 'load.ts', 4)).toHaveAttribute('data-state', 'answer')
  await tab(page, 'main.ts').click()
  await press(page, 'load.ts:4')
  await expect(line(page, 'load.ts', 4)).toBeInViewport()

  // 새로고침해도 놓친 파일이 열린 채로 시작한다.
  await page.reload()
  await expect(line(page, 'load.ts', 4)).toHaveAttribute('data-state', 'answer')
})

test('the other file where the fix also works is accepted and named', async ({ page }) => {
  await answerSummary(page)
  await tab(page, 'sum.ts').click()
  await line(page, 'sum.ts', 4).click()
  await step(page).getByLabel('4번 줄 지시').fill('[ok] 숫자로 바꿔서 더해 줘')
  await press(page, '제출')
  await expect(line(page, 'sum.ts', 4)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).locator('[data-also-line]')).toHaveText('sum.ts:4에 적은 지시도 이곳을 고치라는 말로 보고 채점했어요.')
  await expect(tab(page, 'load.ts')).not.toContainText('놓침')
})

test('a week later, a change with nothing to fix: a mark on a sound line ends it without a retry', async ({ page, user }) => {
  await answerSummary(page)
  await tab(page, 'load.ts').click()
  await line(page, 'load.ts', 4).click()
  await step(page).getByLabel('4번 줄 지시').fill('[ok] 숫자로 바꿔 줘')
  await press(page, '제출')
  await expect(line(page, 'load.ts', 4)).toHaveAttribute('data-state', 'correct')

  expect((await page.request.post(`http://127.0.0.1:${TIME_PORT}/?email=${encodeURIComponent(user.email)}&days=8`)).ok()).toBe(true)
  await page.goto('/learn/typescript')
  await page.locator('[data-todo]').getByRole('link', { name: /복습/ }).click()
  const clean = page.locator('[data-step="review.change.002"]')
  await expect(page.locator('[data-step]:visible')).toHaveCount(1)
  for (let i = 0; i < 3 && !(await clean.isVisible()); i++) await page.getByRole('button', { name: '다음', exact: true }).click()
  await expect(clean).toBeVisible()
  // 내기 전에는 고칠 것이 없다는 말이 화면에도 페이지 데이터에도 없다.
  expect(await page.content()).not.toContain('order.ts에 적은 타입과 같다')
  await clean.getByRole('button', { name: '주문 수와 합계를 한 줄로 돌려준다', exact: true }).click()
  // 001에서 맞았던 자리와 지시를 그대로 낸다.
  await clean.getByRole('tab', { name: /^load\.ts/ }).click()
  await clean.getByRole('tabpanel', { name: /^load\.ts/ }).locator('[data-line="4"]').click()
  await clean.getByLabel('4번 줄 지시').fill('[ok] 숫자로 바꿔 줘')
  await clean.getByRole('button', { name: '제출', exact: true }).click()
  await expect(clean.locator('[data-clean]')).toContainText('이 코드는 요청대로 돌아가요.')
  await expect(clean).toContainText('이 줄을 그대로 둬도 되는 이유가 해설에 있어요.')
  await expect(clean).toContainText('계산대가 금액을 숫자로 보내서')
  await expect(clean.getByRole('button', { name: '다시 제출' })).toHaveCount(0)
  // 해설의 파일과 줄을 누르면 그 파일로 간다.
  await clean.getByRole('tab', { name: /^main\.ts/ }).click()
  await clean.getByRole('button', { name: 'load.ts:4', exact: true }).click()
  await expect(clean.getByRole('tabpanel', { name: /^load\.ts/ }).locator('[data-line="4"]')).toBeInViewport()
})
