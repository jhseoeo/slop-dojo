// 새로 로그인한 사람이 TypeScript를 골라 레슨을 끝내고 다음 날 복습까지 푼다. 실행기, 도감, Go와 섞이지 않는지도 본다.
// 문제는 test/fixtures/content/typescript의 확인용이다. 사이트에 나가는 문제는 content/typescript에 있다.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from './fixtures'
import { TIME_PORT } from './time-port'

test.use({ locale: 'ko-KR' })
test.setTimeout(60_000)
test.skip(!!process.env.PROLANG_E2E_BASE_URL, 'needs the server that playwright.config.ts starts')

const ROUND = '/learn/typescript/types/erased-types'
const REVIEW = 'review.erased-types.002' // 레슨에서는 풀지 않고 넘겨서 다음 날 복습에 나온다
const WRITE = 'write.erased-types.001'
const CHANGE = 'review.change.001'
const file = (path: string) => readFileSync(`test/fixtures/content/typescript/problems/${WRITE}/${path}`, 'utf8')

const others = (page: Page) => page.locator('[data-languages] a')
const step = (page: Page, id: string) => page.locator(`[data-step="${id}"]`)
const line = (page: Page, id: string, n: number) => step(page, id).locator(`[data-code-column] [data-line="${n}"]`)
const press = (page: Page, id: string, name: string) => step(page, id).getByRole('button', { name, exact: true }).click()
const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true }).click()

async function setCode(page: Page, code: string) {
  await step(page, WRITE).locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(code)
}

// 카드를 나누기 전에 저장한 진도와 주소도 같은 문제를 열어야 한다. 카드가 몇 장이든 카드는 1단계, 출력 예측은 2단계다.
test('two cards count as one step in the address and in the saved progress', async ({ page }) => {
  await page.goto(`${ROUND}?step=2`)
  await expect(step(page, 'quiz.erased-types.001')).toBeVisible()
  await expect(page.getByText('3 / 6')).toBeVisible()
  const resume = page.getByRole('link', { name: /이어서 하기/ })
  await expect(async () => {
    await page.goto('/learn/typescript')
    await expect(resume).toHaveAttribute('href', `${ROUND}?step=2`, { timeout: 1000 })
  }).toPass()

  await page.goto(ROUND)
  await next(page)
  await expect(page).toHaveURL(/\?step=1&card=2$/)
  await expect(page.getByText('2 / 6')).toBeVisible()
  await page.reload()
  await expect(step(page, 'card.erased-types.002')).toBeVisible()
  await next(page)
  await expect(page).toHaveURL(/\?step=2$/)
  await page.getByRole('button', { name: '이전', exact: true }).click()
  await expect(step(page, 'card.erased-types.002')).toBeVisible()

  await page.goto(`${ROUND}?step=6`)
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
})

test('a new learner picks TypeScript, finishes the lesson and the next day’s review', async ({ page, user }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/learn\/go$/)
  await expect(others(page)).toHaveText(['Python', 'TypeScript'])
  await others(page).last().click()
  await expect(page).toHaveURL(/\/learn\/typescript$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('TypeScript')
  await expect(page.locator('[data-only-lesson]')).toHaveText('TypeScript 레슨은 지금 이 하나가 전부예요.')
  await expect(page.locator('[data-soon]')).toHaveText('Rust는 준비 중이에요.')
  await page.locator('[data-todo]').getByRole('link').click()
  await expect(step(page, 'card.erased-types.001')).toBeVisible()
  await next(page)
  await expect(step(page, 'card.erased-types.002')).toBeVisible()
  await next(page)
  await press(page, 'quiz.erased-types.001', '1200300')
  await expect(step(page, 'quiz.erased-types.001').getByText('실제로 온 값은 문자열이다')).toBeVisible()
  await next(page)

  // 보이는 테스트는 어긋난 코드에서도 통과한다.
    await press(page, REVIEW, '보이는 테스트 실행')
  await expect(step(page, REVIEW).getByText('테스트를 모두 통과했어요')).toBeVisible({ timeout: 30_000 })
  await next(page)

  const review = 'review.erased-types.001'
  await press(page, review, '회원 object를 통째로 JSON으로 바꾼다')
  await line(page, review, 15).click()
  const box = step(page, review).getByLabel('15번 줄 지시')
  await expect(box).toHaveAttribute('placeholder', /null 말고 빈 배열/)
  await box.fill('이름과 가입일만 넣은 새 object를 만들어 줘')
  await press(page, review, '제출')
  await expect(line(page, review, 15)).toHaveAttribute('data-state', 'correct')
  await next(page)

  const brief = step(page, 'brief.erased-types.001')
  await brief.getByLabel('조건 1', { exact: true }).fill('[ok] 숫자가 아니면 에러를 내 줘')
  await press(page, 'brief.erased-types.001', '제출')
  await expect(brief.locator('[data-condition]').first()).toHaveAttribute('data-verdict', 'covered')
  // 조건 문장의 백틱은 글자로 남지 않고 코드로 그린다.
  await expect(brief.locator('[data-condition] p.font-semibold code')).toHaveText('price')
  await next(page)
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page.locator(`[data-optional="${WRITE}"]`)).toContainText('TypeScript 문법을 손으로')

  await expect(async () => {
    await page.goto('/learn/typescript')
    await expect(page.locator('ol').getByRole('img', { name: '완료' })).toHaveCount(1, { timeout: 1000 })
  }).toPass()
  await page.getByRole('link', { name: '도감', exact: true }).click()
  await expect(page).toHaveURL(/\/dex\/typescript$/)
  await expect(page.getByRole('heading', { name: 'TypeScript 도감', exact: true })).toBeVisible()
  await expect(others(page)).toHaveText(['Go', 'Python'])

  // 진도와 복습은 언어마다 따로다. 첫 화면은 마지막으로 공부한 언어를 연다.
  await others(page).first().click()
  await expect(page).toHaveURL(/\/dex\/go$/)
  await page.goto('/learn/go')
  await expect(page.locator('ol').getByRole('img', { name: '완료' })).toHaveCount(0)
  await page.goto('/')
  await expect(page).toHaveURL(/\/learn\/typescript$/)

  // 다음 날. Go 화면은 TypeScript에 복습이 있다고 알리지만 자기 할 일에는 넣지 않는다.
  const moved = await page.request.post(`http://127.0.0.1:${TIME_PORT}/?email=${encodeURIComponent(user.email)}&days=1`)
  expect(moved.ok()).toBe(true)
  await page.goto('/learn/go')
  await expect(page.locator('[data-todo]').getByRole('link', { name: /복습/ })).toHaveCount(0)
  await expect(others(page)).toHaveText(['Python', 'TypeScript · 복습 2개'])
  await others(page).last().click()
  await page.locator('[data-todo]').getByRole('link', { name: '오늘 복습 2개 풀기' }).click()
  await expect(page).toHaveURL(/\/learn\/typescript\/today(\?|$)/)
  await expect(page.locator('[data-step^="review."]:visible')).toHaveAttribute('data-step', REVIEW)
  await press(page, REVIEW, 'JSON을 읽어 가격을 차례로 더한다')
  await line(page, REVIEW, 10).click()
  await step(page, REVIEW).getByLabel('10번 줄 지시').fill('숫자로 바꿔 줘')
  await press(page, REVIEW, '제출')
  await expect(line(page, REVIEW, 10)).toHaveAttribute('data-state', 'correct')
  await next(page)
  // 레슨을 끝낸 다음 날이라 변경 리뷰도 맨 뒤에 나온다 (change-review.spec.ts가 화면을 본다).
  await press(page, CHANGE, '주문 수와 합계를 한 줄로 돌려준다')
  await step(page, CHANGE).getByRole('tab', { name: /^load\.ts/ }).click()
  await step(page, CHANGE).getByRole('tabpanel').locator('[data-line="4"]').click()
  await step(page, CHANGE).getByLabel('4번 줄 지시').fill('숫자로 바꿔 줘')
  await press(page, CHANGE, '제출')
  await expect(step(page, CHANGE).getByRole('tabpanel').locator('[data-line="4"]')).toHaveAttribute('data-state', 'correct')
  await next(page)
  await expect(page.getByText('복습 끝', { exact: true })).toBeVisible()
  await expect(async () => {
    await page.goto('/learn/go')
    await expect(others(page)).toHaveText(['Python', 'TypeScript'], { timeout: 1000 })
  }).toPass()
})

test('writing: output, failed and passed tests, type errors, endless loops', async ({ page }) => {
  const s = step(page, WRITE)
  await page.goto(`${ROUND}?step=7`)
  // 편집기 문법은 따로 받는다. 받으면 키워드가 칸으로 나뉜다.
  await expect(s.locator('.cm-line').first().locator('span', { hasText: 'interface' }).first()).toBeVisible()
  await press(page, WRITE, '실행')
  await expect(s.getByTestId('stdout')).toHaveText("{ name: 'Mina', email: 'mina@example.com' }\n", { timeout: 30_000 })
  await press(page, WRITE, '채점')
  await expect(s.locator('[data-status="fail"]').first()).toBeVisible()

  await setCode(page, file('solution/main.ts'))
  await press(page, WRITE, '채점')
  await expect(s.getByText('테스트를 모두 통과했어요')).toBeVisible()
  await expect(s.locator('[data-status="fail"]')).toHaveCount(0)

  await setCode(page, 'const n: number = "3";\nconsole.log(n);\n')
  await press(page, WRITE, '실행')
  await expect(s.getByTestId('diagnostics')).toContainText("main.ts:1:7: error TS2322: Type 'string' is not assignable to type 'number'")

  await setCode(page, 'console.log("start");\nwhile (true) {}\n')
  await press(page, WRITE, '실행')
  await expect(s.getByText('5초 안에 끝나지 않아 멈췄어요')).toBeVisible()
  await expect(s.getByTestId('stdout')).toHaveText('start\n')
  await press(page, WRITE, '실행')
  await press(page, WRITE, '중지')
  await expect(s.getByRole('button', { name: '실행', exact: true })).toBeEnabled()

  // 멈춘 뒤에도 다시 돌고, 학습 코드는 사이트의 쿠키와 화면에 닿지 못한다.
  await setCode(page, 'console.log(["document", "localStorage", "cookieStore", "parent"].map((k) => typeof Reflect.get(globalThis, k)));\n')
  await press(page, WRITE, '실행')
  await expect(s.getByTestId('stdout')).toHaveText("[ 'undefined', 'undefined', 'undefined', 'undefined' ]\n")
})

test('a failed download says which language and can be retried', async ({ page, context }) => {
  const compiler = (u: URL) => u.pathname.endsWith('/typescript.js')
  await context.route(compiler, (r) => r.abort())
  await page.goto(`${ROUND}?step=7`)
  await press(page, WRITE, '실행')
  await expect(step(page, WRITE).getByText('TypeScript 실행 환경을 받지 못했어요').first()).toBeVisible()
  await expect(step(page, WRITE).getByText('runner.errors')).toHaveCount(0)
  await context.unroute(compiler)
  await step(page, WRITE).getByRole('button', { name: '다시 시도' }).click()
  await press(page, WRITE, '실행')
  await expect(step(page, WRITE).getByTestId('stdout')).toBeVisible({ timeout: 30_000 })
})

test('runner files are cached for good only at their hashed address', async ({ request }) => {
  const manifest = await request.get('/artifacts/ts6.0.3/manifest.json')
  expect(manifest.headers()['cache-control']).not.toContain('immutable')
  const { files } = await manifest.json()
  const sandbox = await request.get(`/artifacts/ts6.0.3/sandbox.js?sha=${files['sandbox.js'].sha256}`)
  expect(sandbox.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
})
