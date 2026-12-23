// 오늘 복습을 여러 날에 걸쳐 끝까지 푼다. 날은 time-server.ts가 기록을 앞으로 옮겨서 넘긴다.
// 가입과 레슨을 한 번만 하려고 하나로 묶었다. 문제는 test/fixtures/content/go의 review.slice-window.001(두 곳),
// review.zero-value.001(한 곳), review.zero-value.002(고칠 것 없음)이고 레슨에는 나오지 않는다.
import { expect, test, type Page } from './fixtures'
import { line as lessonLine, mark as lessonMark, submit as lessonSubmit } from './review-helpers'
import { TIME_PORT } from './time-port'

test.use({ locale: 'ko-KR' })
test.setTimeout(30_000) // 실행기를 쓰지 않아서 기본값(3분)까지 기다릴 일이 없다
test.skip(!!process.env.PROLANG_E2E_BASE_URL, 'needs the server that playwright.config.ts starts')

const step = (page: Page, id: string) => page.locator(`[data-step="${id}"]`)
// 답 밑에 펼치는 설명 카드에도 줄 번호가 있어 왼쪽 코드 열에서만 찾는다.
const line = (page: Page, id: string, n: number) => step(page, id).locator(`[data-code-column] [data-line="${n}"]`)
const press = (page: Page, id: string, name: string) => step(page, id).getByRole('button', { name, exact: true }).click()
const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true }).click()
const recap = (page: Page) => page.locator('[data-recap] li')
const todo = (page: Page) => page.locator('[data-todo]')

const TWO = 'review.slice-window.001'
const ONE = 'review.zero-value.001'
const CLEAN = 'review.zero-value.002'

async function passDays(page: Page, email: string, days: number) {
  const r = await page.request.post(`http://127.0.0.1:${TIME_PORT}/?email=${encodeURIComponent(email)}&days=${days}`)
  expect(r.ok(), await r.text()).toBe(true)
}

async function mark(page: Page, id: string, n: number, instruction: string) {
  await line(page, id, n).click()
  await step(page, id).getByLabel(`${n}번 줄 지시`).fill(instruction)
}

// 고칠 것 없는 문제가 놓이는 자리는 정해 두지 않았다. 나올 때까지 넘긴다.
async function goTo(page: Page, id: string) {
  await expect(page.locator('[data-step]:visible')).toHaveCount(1)
  for (let i = 0; i < 5 && !(await step(page, id).isVisible()); i++) await next(page)
  await expect(step(page, id)).toBeVisible()
}

async function finish(page: Page) {
  const done = page.getByText('복습 끝', { exact: true })
  for (let i = 0; i < 5 && !(await done.isVisible()); i++) await next(page)
  await expect(done).toBeVisible()
}

// 하나뿐인 maps 레슨을 쓰기만 빼고 다 맞힌다.
async function finishLesson(page: Page) {
  await page.goto('/learn/go/basics/maps?step=2')
  await step(page, 'quiz.maps.001').getByRole('button', { name: '3 0 true 0 false' }).click()
  await next(page)
  await next(page)
  await lessonMark(page, 18, '안쪽 map이 nil이라 panic')
  await lessonSubmit(page)
  await expect(lessonLine(page, 18)).toHaveAttribute('data-state', 'correct')
  await next(page)
  const brief = step(page, 'brief.nil-map-write.001')
  await brief.getByLabel('조건 1', { exact: true }).fill('[ok] 안쪽 map을 만들어 줘')
  await brief.getByLabel('조건 2', { exact: true }).fill('[ok] 자른 slice는 복사해 줘')
  await brief.getByRole('button', { name: '제출', exact: true }).click()
  await expect(brief.locator('[data-condition][data-verdict="covered"]')).toHaveCount(2)
  await next(page)
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  // 끝낸 것은 기다리지 않고 저장한다. 저장되기 전에 날을 넘기지 않는다.
  await expect(async () => {
    await page.goto('/learn/go')
    await expect(page.locator('ol').getByRole('img', { name: '완료' })).toHaveCount(1, { timeout: 1000 })
  }).toPass()
}

test("today's review from opening it to the last screen, over several days", async ({ page, user }) => {
  await finishLesson(page)
  await passDays(page, user.email, 1)

  await test.step('레슨을 다 끝낸 트랙에서 복습이 주 버튼이고, 누르면 열린다', async () => {
    await page.goto('/learn/go')
    const open = todo(page).getByRole('link')
    await expect(open).toHaveText(['오늘 복습 2개 풀기'])
    await expect(open).toHaveClass(/btn-primary/)
    await open.click()
    await expect(step(page, TWO)).toBeVisible()
    await expect(page).toHaveURL(/\/today\?step=1$/)
  })

  await test.step('두 곳 중 하나만 찾으면 남은 개수를 알려 주고, 마저 찾으면 답이 열린다', async () => {
    const s = step(page, TWO)
    await expect(s.locator('[data-counts="hidden"]')).toHaveText('어긋난 곳 찾기')
    await expect(s).not.toContainText(/곳 \d개/)
    await s.getByRole('button', { name: '앞의 세 명을 이름순으로 돌려준다.' }).click()
    await mark(page, TWO, 9, '앞의 세 명을 복사해 줘')
    await press(page, TWO, '제출')
    await expect(line(page, TWO, 9)).toHaveAttribute('data-state', 'correct')
    await expect(s.locator('[data-rewrite]')).toContainText('아직 못 찾은 곳 1개')
    await expect(s.locator('[data-model-instruction]')).toHaveCount(0)
    // 지시가 틀리면 그 자리에서 고쳐 쓴다.
    await mark(page, TWO, 10, '[wrong] 거꾸로 정렬해 줘')
    await press(page, TWO, '다시 제출')
    await expect(s.locator('[data-rewrite]')).toContainText('지시를 고쳐 쓸 곳 1개')
    await s.getByLabel('10번 줄 지시').fill('slices.Sort를 써 줘')
    await press(page, TWO, '다시 제출')
    await expect(line(page, TWO, 10)).toHaveAttribute('data-state', 'correct')
    await expect(s.locator('[data-model-instruction]')).toHaveCount(2)
    await expect(s.locator('[data-rewrite]')).toHaveCount(0)
    await expect(s.locator('[data-card-recall]')).toHaveCount(0) // 놓친 것은 카드가 없는 관례다
  })

  await test.step('도중에 새로고침해도 같은 문제의 같은 자리에 남는다', async () => {
    await next(page)
    await expect(step(page, ONE)).toBeVisible()
    await page.reload()
    await expect(step(page, ONE)).toBeVisible()
    await expect(page.getByText('2 / 2')).toBeVisible()
  })

  await test.step('고칠 곳이 있는 코드에 "고칠 것 없음"을 내면 틀리고, 답을 볼 수 있다', async () => {
    const s = step(page, ONE)
    const nothing = s.getByRole('button', { name: '고칠 것 없음' })
    await expect(nothing).toBeDisabled()
    await s.getByRole('button', { name: /재고표에서 물건의 수를 찾아/ }).click()
    await line(page, ONE, 5).click()
    await expect(nothing).toBeDisabled() // 줄을 표시했으면 누를 수 없다
    await line(page, ONE, 5).click()
    await nothing.click()
    await expect(s.getByText('이 코드에는 고칠 곳이 있어요.')).toBeVisible()
    await expect(s.locator('[data-rewrite]')).toContainText('아직 못 찾은 곳 1개')
    // 답이 열리기 전에는 어느 밑구조인지 알려 주지 않는다.
    await expect(s.locator('[data-card-recall]')).toHaveCount(0)
    await press(page, ONE, '답 보기')
    await expect(line(page, ONE, 6)).toHaveAttribute('data-state', 'answer')
    await expect(s.locator('[data-model-instruction]')).toContainText('키가 있는지 확인해 줘')
    await expect(s.locator('[data-rewrite]')).toHaveCount(0)
  })

  await test.step('놓친 밑구조의 설명 카드를 그 자리에서 키보드로 여닫고, 새로고침해도 답은 열려 있다', async () => {
    const s = step(page, ONE)
    const card = s.locator('[data-card-recall]')
    const body = card.getByText('Go의 해시 테이블이다')
    await expect(card).toHaveCount(1)
    await expect(body).toBeHidden()
    const url = page.url()
    await card.locator('summary').focus()
    await page.keyboard.press('Enter')
    await expect(body).toBeVisible()
    await expect(card.getByTestId('code-view')).toBeVisible()
    await expect(card.getByTestId('expected-output')).toBeVisible()
    await page.keyboard.press('Space')
    await expect(body).toBeHidden()
    expect(page.url()).toBe(url)
    await page.reload()
    await expect(step(page, ONE)).toBeVisible()
    await expect(s.locator('[data-model-instruction]')).toContainText('키가 있는지 확인해 줘')
    await expect(card).toHaveCount(1)
    await expect(body).toBeHidden()
    // 다시 고르거나 다시 낼 수 없다.
    await expect(s.getByRole('button', { name: /재고표에서 물건의 수를 찾아/ })).toBeDisabled()
    await expect(s.getByRole('button', { name: /제출|고칠 것 없음/ })).toHaveCount(0)
  })

  await test.step('끝 화면은 새로고침 전에 푼 것까지 첫 답을 보여 주고, 트랙에는 할 복습이 없다', async () => {
    await finish(page)
    const results = [/코드 리뷰.*거의, 다시 써서 맞음다시 보기$/, /코드 리뷰.*틀림다시 보기$/]
    await expect(recap(page)).toHaveText(results)
    await page.reload()
    await expect(recap(page)).toHaveText(results)
    // 새로고침한 뒤에도 줄을 누르면 고쳐 쓴 답이 아니라 첫 답이 열린다.
    const url = page.url()
    await recap(page).first().getByRole('button').click()
    const two = step(page, TWO)
    await expect(line(page, TWO, 9)).toHaveAttribute('data-state', 'correct')
    await expect(line(page, TWO, 10)).toHaveAttribute('data-state', 'answer') // 첫 답에서 놓친 곳
    await expect(two.getByLabel('9번 줄 지시')).toHaveValue('앞의 세 명을 복사해 줘')
    await expect(two.locator('[data-model-instruction]')).toHaveCount(2)
    await page.getByRole('button', { name: '끝 화면으로' }).click()
    await recap(page).last().getByRole('button').click()
    await expect(step(page, ONE).getByText('처음에 "고칠 것 없음"을 냈어요.')).toBeVisible()
    await page.getByRole('button', { name: '끝 화면으로' }).click()
    expect(page.url()).toBe(url)
    await page.getByRole('link', { name: '단원 목록으로' }).click()
    await expect(page).toHaveURL(/\/learn\/go$/)
    await expect(page.locator('[data-next-review]')).toContainText('지금 할 복습은 없어요.')
    await expect(todo(page).getByRole('link')).toHaveCount(0)
  })

  await test.step('다음 날: 어제 답을 본 문제뿐이면 내지 않고, 언제 열리는지 알린다', async () => {
    await passDays(page, user.email, 1)
    await page.goto('/learn/go')
    await expect(page.locator('[data-next-review]')).toContainText('다음 복습은')
    await expect(todo(page).getByRole('link')).toHaveCount(0)
  })

  await test.step('그다음 날: 멀쩡한 코드에 "고칠 것 없음"을 내면 맞는다', async () => {
    await passDays(page, user.email, 1)
    await page.goto('/learn/go/today')
    await goTo(page, CLEAN)
    const s = step(page, CLEAN)
    await expect(s.locator('[data-counts="hidden"]')).toHaveText('어긋난 곳 찾기')
    await s.getByRole('button', { name: '고른 물건의 재고를 모두 더한다.' }).click()
    await press(page, CLEAN, '고칠 것 없음')
    await expect(s.locator('[data-clean]')).toContainText('맞아요. 고칠 것이 없는 코드예요.')
    await expect(s.getByText('그대로 둬도 되는 이유')).toBeVisible()
    await finish(page)
    await expect(recap(page).filter({ hasText: '맞음' })).toHaveCount(1)
  })

  await test.step('한 달 뒤: 멀쩡한 코드에 줄을 표시하면 틀렸다고 하지 않고 이유를 보여 준다', async () => {
    await passDays(page, user.email, 31)
    await page.goto('/learn/go/today')
    await goTo(page, CLEAN)
    const s = step(page, CLEAN)
    await s.getByRole('button', { name: '고른 물건의 재고를 모두 더한다.' }).click()
    await mark(page, CLEAN, 8, 'ok로 확인해 줘')
    await press(page, CLEAN, '제출')
    await expect(s.locator('[data-clean]')).toContainText('이 코드는 요청대로 돌아가요.')
    await expect(line(page, CLEAN, 8)).toContainText('요청대로 동작')
    await expect(s.locator('[data-feedback]')).toHaveText('이 줄을 그대로 둬도 되는 이유가 해설에 있어요.')
    await expect(s.getByRole('button', { name: '답 보기' })).toHaveCount(0)
    await finish(page)
    await expect(recap(page).filter({ hasText: '고칠 것 없는 코드' })).toHaveCount(1)
  })
})
