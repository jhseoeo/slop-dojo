// Python은 아직 준비 중이라 배포된 사이트에서는 열리지 않는다. 이 서버에서만 미리 열어(playwright.config.ts의 PROLANG_PREVIEW_LANGUAGES)
// 레슨과 실행기가 끝까지 도는지, 다른 언어를 공부하는 사람은 Python 파일을 받지 않는지 본다.
// 문제는 test/fixtures/content/python의 확인용이다.
import { readFileSync } from 'node:fs'
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR' })
test.setTimeout(60_000)
test.skip(!!process.env.PROLANG_E2E_BASE_URL, 'needs the server that playwright.config.ts starts')

const ROUND = '/learn/python/empty/falsy-values'
const WRITE = 'write.falsy-values.001'
const ARTIFACTS = '/artifacts/py314.0.8'
const file = (path: string) => readFileSync(`test/fixtures/content/python/problems/${WRITE}/${path}`, 'utf8')

const step = (page: Page, id: string) => page.locator(`[data-step="${id}"]`)
const line = (page: Page, id: string, n: number) => step(page, id).locator(`[data-code-column] [data-line="${n}"]`)
const press = (page: Page, id: string, name: string) => step(page, id).getByRole('button', { name, exact: true }).click()
const next = (page: Page) => page.getByRole('button', { name: '다음', exact: true }).click()

async function setCode(page: Page, code: string) {
  await step(page, WRITE).locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(code)
}

test('a new learner picks Python from three languages and finishes the lesson', async ({ page }) => {
  await page.goto('/learn/go')
  const others = page.locator('[data-languages] a')
  await expect(others).toHaveText(['Python', 'TypeScript'])
  await others.first().click()
  await expect(page).toHaveURL(/\/learn\/python$/)
  await expect(others).toHaveText(['Go', 'TypeScript'])
  await page.locator('[data-todo]').getByRole('link').click()
  await expect(step(page, 'card.falsy-values.001').locator('[data-line="2"]').first()).toContainText('return str(stock or "unknown")')
  await next(page)
  await press(page, 'quiz.falsy-values.001', '1')
  await next(page)

  const first = 'review.falsy-values.002'
  await press(page, first, '온도가 있는 센서만 모아 평균을 낸다')
  await line(page, first, 11).click()
  await expect(step(page, first).getByLabel('11번 줄 지시')).toHaveAttribute('placeholder', /None 말고 빈 list/)
  await step(page, first).getByLabel('11번 줄 지시').fill('None만 빼고 0도는 넣어 줘')
  await press(page, first, '제출')
  await expect(line(page, first, 11)).toHaveAttribute('data-state', 'correct')
  await next(page)

  // 보이는 테스트는 어긋난 코드에서도 통과한다.
  const second = 'review.falsy-values.001'
  await press(page, second, '예제 테스트 실행')
  await expect(step(page, second).getByText('테스트를 모두 통과했어요')).toBeVisible({ timeout: 30_000 })
  await next(page)
  const brief = step(page, 'brief.falsy-values.001')
  await brief.getByLabel('조건 1', { exact: true }).fill('[ok] 0시는 그대로 써 줘')
  await press(page, 'brief.falsy-values.001', '제출')
  await expect(brief.locator('[data-condition]').first()).toHaveAttribute('data-verdict', 'covered')
  await next(page)
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page.locator(`[data-optional="${WRITE}"]`)).toContainText('Python 문법을 손으로')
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
    await press(page, id, '예제 테스트 실행')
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
