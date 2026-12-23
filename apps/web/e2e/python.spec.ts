// 새로 로그인한 사람이 Python을 골라 레슨을 끝내고 다음 날 복습까지 푼다. 실행기, 도감, 다른 언어와 섞이지 않는지도 본다.
// 문제는 test/fixtures/content/python의 확인용이다. 사이트에 나가는 문제는 content/python에 있다.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from './fixtures'
import { TIME_PORT } from './time-port'

test.use({ locale: 'ko-KR' })
test.setTimeout(60_000)
test.skip(!!process.env.PROLANG_E2E_BASE_URL, 'needs the server that playwright.config.ts starts')

const ROUND = '/learn/python/empty/falsy-values'
const REVIEW = 'review.falsy-values.002' // 레슨에서는 풀지 않고 넘겨서 다음 날 복습에 나온다
const CHANGE = 'review.change.001' // 모듈이 여럿이다
const WRITE = 'write.falsy-values.001'
const ARTIFACTS = '/artifacts/py314.0.8'
const file = (path: string) => readFileSync(`test/fixtures/content/python/problems/${WRITE}/${path}`, 'utf8')

const others = (page: Page) => page.locator('[data-languages] a')
const step = (page: Page, id: string) => page.locator(`[data-step="${id}"]`)
const line = (page: Page, id: string, n: number) => step(page, id).locator(`[data-code-column] [data-line="${n}"]`)
const press = (page: Page, id: string, name: string) => step(page, id).getByRole('button', { name, exact: true }).click()
const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true }).click()

async function passes(page: Page, id: string) {
  await press(page, id, '보이는 테스트 실행')
  // 도는 동안에는 앞 결과가 남아 있고 버튼이 잠긴다.
  await expect(step(page, id).getByRole('button', { name: '보이는 테스트 실행', exact: true })).toBeEnabled({ timeout: 30_000 })
  await expect(step(page, id).getByText('테스트를 모두 통과했어요')).toBeVisible()
}

async function setCode(page: Page, code: string) {
  await step(page, WRITE).locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(code)
}

test('a new learner picks Python, finishes the lesson and the next day’s review', async ({ page, user }) => {
  await page.goto('/')
  await expect(page).toHaveURL(/\/learn\/go$/)
  await expect(others(page)).toHaveText(['Python', 'TypeScript'])
  await others(page).first().click()
  await expect(page).toHaveURL(/\/learn\/python$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Python')
  await expect(page.locator('[data-only-lesson]')).toHaveText('Python 레슨은 지금 이 하나가 전부예요.')
  await expect(page.locator('[data-soon]')).toHaveText('Rust는 준비 중이에요.')
  await expect(others(page)).toHaveText(['Go', 'TypeScript'])
  await page.locator('[data-todo]').getByRole('link').click()
  await expect(step(page, 'card.falsy-values.001').locator('[data-line="2"]').first()).toContainText('return str(stock or "unknown")')
  await next(page)
  await press(page, 'quiz.falsy-values.001', '1')
  await next(page)

  // 보이는 테스트는 어긋난 코드에서도 통과한다.
  await press(page, REVIEW, '보이는 테스트 실행')
  await expect(step(page, REVIEW).getByText('테스트를 모두 통과했어요')).toBeVisible({ timeout: 30_000 })
  await next(page)

  const review = 'review.falsy-values.001'
  await press(page, review, '요금에서 할인율만큼 뺀다')
  await line(page, review, 14).click()
  const box = step(page, review).getByLabel('14번 줄 지시')
  await expect(box).toHaveAttribute('placeholder', /None 말고 빈 list/)
  await box.fill('None일 때만 기본 할인율을 써 줘')
  await press(page, review, '제출')
  await expect(line(page, review, 14)).toHaveAttribute('data-state', 'correct')
  await next(page)

  const brief = step(page, 'brief.falsy-values.001')
  await brief.getByLabel('조건 1', { exact: true }).fill('[ok] 0시는 그대로 써 줘')
  await press(page, 'brief.falsy-values.001', '제출')
  await expect(brief.locator('[data-condition]').first()).toHaveAttribute('data-verdict', 'covered')
  await next(page)
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page.locator(`[data-optional="${WRITE}"]`)).toContainText('Python 문법을 손으로')

  await expect(async () => {
    await page.goto('/learn/python')
    await expect(page.locator('ol').getByRole('img', { name: '완료' })).toHaveCount(1, { timeout: 1000 })
  }).toPass()
  await page.getByRole('link', { name: '도감', exact: true }).click()
  await expect(page).toHaveURL(/\/dex\/python$/)
  await expect(page.getByRole('heading', { name: 'Python 도감', exact: true })).toBeVisible()

  // 진도와 복습은 언어마다 따로다. 첫 화면은 마지막으로 공부한 언어를 연다.
  for (const other of ['go', 'typescript']) {
    await page.goto(`/learn/${other}`)
    await expect(page.locator('ol').getByRole('img', { name: '완료' })).toHaveCount(0)
  }
  await page.goto('/')
  await expect(page).toHaveURL(/\/learn\/python$/)

  // 다음 날. 넘긴 문제가 Python 복습에만 나온다.
  const moved = await page.request.post(`http://127.0.0.1:${TIME_PORT}/?email=${encodeURIComponent(user.email)}&days=1`)
  expect(moved.ok()).toBe(true)
  await page.goto('/learn/typescript')
  await expect(page.locator('[data-todo]').getByRole('link', { name: /복습/ })).toHaveCount(0)
  await expect(others(page)).toHaveText(['Go', 'Python · 복습 2개'])
  await others(page).last().click()
  await page.locator('[data-todo]').getByRole('link', { name: '오늘 복습 2개 풀기' }).click()
  await expect(page).toHaveURL(/\/learn\/python\/today(\?|$)/)
  await expect(page.locator('[data-step^="review."]:visible')).toHaveAttribute('data-step', REVIEW)
  await passes(page, REVIEW)
  await press(page, REVIEW, '온도가 있는 센서만 모아 평균을 낸다')
  await line(page, REVIEW, 11).click()
  await step(page, REVIEW).getByLabel('11번 줄 지시').fill('None만 빼고 0도는 넣어 줘')
  await press(page, REVIEW, '제출')
  await expect(line(page, REVIEW, 11)).toHaveAttribute('data-state', 'correct')
  await next(page)

  // 맨 뒤는 변경 리뷰다. 보이는 테스트가 모듈의 값을 바꿔도, 이어서 돌리면 처음 값에서 시작한다.
  await expect(step(page, CHANGE).getByRole('tab')).toHaveText(['main.py+1 −1', 'settings.py그대로', 'ticket.py+1'])
  await passes(page, CHANGE)
  await passes(page, CHANGE)
  await press(page, CHANGE, '정기권이 있으면 거기 적힌 요금을, 없으면 시간만큼 요금을 받는다')
  await step(page, CHANGE).getByRole('tab', { name: /^main\.py/ }).click()
  await line(page, CHANGE, 10).click()
  await step(page, CHANGE).getByLabel('10번 줄 지시').fill('[ok] None일 때만 시간으로 계산해 줘')
  await press(page, CHANGE, '제출')
  await expect(line(page, CHANGE, 10)).toHaveAttribute('data-state', 'correct')
  await next(page)
  await expect(page.getByText('복습 끝', { exact: true })).toBeVisible()
  await expect(async () => {
    await page.goto('/learn/typescript')
    await expect(others(page)).toHaveText(['Go', 'Python'], { timeout: 1000 })
  }).toPass()
})

test('writing: output, failed and passed tests, errors, endless loops', async ({ page }) => {
  const s = step(page, WRITE)
  await page.goto(`${ROUND}?step=7`)
  // 편집기 문법은 따로 받는다. 받으면 키워드가 칸으로 나뉜다.
  await expect(s.locator('.cm-line').first().locator('span', { hasText: 'def' }).first()).toBeVisible()
  await press(page, WRITE, '채점')
  await expect(s.locator('[data-status="fail"]').first()).toBeVisible({ timeout: 30_000 })
  await expect(s.getByText("assert 'None' == '(no memo)'").first()).toBeVisible()

  await setCode(page, file('solution/main.py'))
  await press(page, WRITE, '채점')
  await expect(s.getByText('테스트를 모두 통과했어요')).toBeVisible()
  await expect(s.locator('[data-status="fail"]')).toHaveCount(0)

  await setCode(page, 'print("a")\ndef f(:\n')
  await press(page, WRITE, '실행')
  await expect(s.getByText('문법 오류', { exact: true })).toBeVisible()
  await expect(s.getByTestId('diagnostics')).toContainText('main.py:2:7: SyntaxError: invalid syntax')

  await setCode(page, 'print("start")\nwhile True:\n    pass\n')
  await press(page, WRITE, '실행')
  await expect(s.getByText('5초 안에 끝나지 않아 멈췄어요')).toBeVisible()
  await expect(s.getByTestId('stdout')).toHaveText('start\n')
  await press(page, WRITE, '실행')
  await press(page, WRITE, '중지')
  await expect(s.getByRole('button', { name: '실행', exact: true })).toBeEnabled()

  // 멈춘 뒤에도 다시 돌고, 학습 코드는 사이트의 쿠키와 화면에 닿지 못한다.
  await setCode(page, 'import js\n\nprint([hasattr(js, k) for k in ("document", "localStorage", "cookieStore", "parent")])\n')
  await press(page, WRITE, '실행')
  await expect(s.getByTestId('stdout')).toHaveText('[False, False, False, False]\n')
})

test('a failed download says which language and can be retried', async ({ page, context }) => {
  const wasm = (u: URL) => u.pathname.endsWith('/pyodide.asm.wasm')
  await context.route(wasm, (r) => r.abort())
  await page.goto(`${ROUND}?step=7`)
  await press(page, WRITE, '실행')
  await expect(step(page, WRITE).getByText('Python 실행 환경을 받지 못했어요').first()).toBeVisible()
  await context.unroute(wasm)
  await step(page, WRITE).getByRole('button', { name: '다시 시도' }).click()
  await setCode(page, 'print("ok")\n')
  await press(page, WRITE, '실행')
  await expect(step(page, WRITE).getByTestId('stdout')).toHaveText('ok\n', { timeout: 30_000 })
})

// 버튼이 화면 맨 아래에 걸리는 높이에서도 받는 상태, 받기 실패, 결과가 스크롤 없이 보인다.
test('a review shows the download, a failure and the result without scrolling', async ({ page, context }) => {
  const id = 'review.falsy-values.001'
  const wasm = (u: URL) => u.pathname.endsWith('/pyodide.asm.wasm')
  let fail = () => {}
  const held = new Promise<void>((resolve) => (fail = resolve))
  await context.route(wasm, async (r) => {
    await held
    await r.abort()
  })
  await page.goto(`${ROUND}?step=4`)
  const button = step(page, id).getByRole('button', { name: '보이는 테스트 실행', exact: true })
  const { y, height } = (await button.boundingBox())!
  await page.setViewportSize({ width: 1280, height: Math.ceil(y + height + 80) })
  await button.click()
  await expect(step(page, id).getByText(/Python 실행 환경을 받는 중 \d+%/)).toBeInViewport({ ratio: 1 })
  fail()
  await expect(step(page, id).getByText('Python 실행 환경을 받지 못했어요')).toBeInViewport({ ratio: 1 })
  await context.unroute(wasm)
  await button.click()
  await expect(step(page, id).getByText('테스트를 모두 통과했어요')).toBeInViewport({ ratio: 1, timeout: 30_000 })
})

test('only Python pages fetch the Python runner', async ({ page }) => {
  const scripts: string[] = []
  const artifacts: string[] = []
  page.on('response', async (r) => {
    const { pathname } = new URL(r.url())
    if (pathname.startsWith('/artifacts/')) artifacts.push(pathname)
    if (r.request().resourceType() === 'script') scripts.push(await r.text().catch(() => ''))
  })
  const visit = async (path: string, id: string) => {
    scripts.length = artifacts.length = 0
    await page.goto(path)
    await press(page, id, '보이는 테스트 실행')
    await expect(step(page, id).getByText('테스트를 모두 통과했어요')).toBeVisible({ timeout: 30_000 })
    return { code: scripts.some((s) => s.includes('pyodide.asm.wasm')), files: artifacts.filter((a) => a.startsWith(ARTIFACTS)).length }
  }
  expect(await visit('/learn/typescript/types/erased-types?step=3', 'review.erased-types.002')).toEqual({ code: false, files: 0 })
  // manifest, 묶은 코드, wasm, 표준 라이브러리, 휠 셋
  expect(await visit(`${ROUND}?step=4`, 'review.falsy-values.001')).toEqual({ code: true, files: 7 })
})

test('runner files are cached for good only at their hashed address', async ({ request }) => {
  const manifest = await request.get(`${ARTIFACTS}/manifest.json`)
  expect(manifest.headers()['cache-control']).not.toContain('immutable')
  const { files } = await manifest.json()
  const js = await request.get(`${ARTIFACTS}/python.js?sha=${files['python.js'].sha256}`)
  expect(js.headers()['cache-control']).toBe('public, max-age=31536000, immutable')
})
