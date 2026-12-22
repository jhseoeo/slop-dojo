import { readFileSync } from 'node:fs'
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR' })

const FIXTURE = 'test/fixtures/content/go/problems/write.maps.001'
const STARTER = readFileSync(`${FIXTURE}/starter/main.go`, 'utf8')
const SOLUTION = readFileSync(`${FIXTURE}/solution/main.go`, 'utf8')

const step = (page: Page) => page.locator('[data-step="write.maps.001"]')

async function openWrite(page: Page) {
  await page.goto('/learn/go/basics/maps')
  await page.getByRole('button', { name: '다음' }).click()
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('3 / 5')).toBeVisible()
}

async function setCode(page: Page, code: string) {
  await step(page).locator('.cm-content').click()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(code)
}

const editorText = (page: Page) =>
  step(page).locator('.cm-content').evaluate((e) => [...e.querySelectorAll('.cm-line')].map((l) => l.textContent).join('\n'))

test('starter fails the hidden tests', async ({ page }) => {
  await openWrite(page)
  await step(page).getByRole('button', { name: '채점' }).click()
  const results = step(page).getByTestId('test-result')
  await expect(results).toHaveCount(3)
  await expect(results.filter({ has: page.locator('[data-status="fail"]') })).toHaveCount(3)
  await expect(step(page).getByText('TestGroupByLenEmptyIsUsable')).toBeVisible()
})

test('a failed write shows as wrong, not skipped, on the finished screen', async ({ page }) => {
  await openWrite(page)
  const next = page.getByRole('button', { name: '다음' })
  await step(page).getByRole('button', { name: '채점' }).click()
  await expect(step(page).getByTestId('test-result')).toHaveCount(3)
  await expect(next).not.toHaveClass(/btn-primary/) // 고쳐서 다시 채점하는 것이 먼저다
  for (let i = 0; i < 3; i++) await next.click()
  await expect(page.locator('[data-recap] li').filter({ hasText: '코드 쓰기' })).toHaveText('코드 쓰기틀림')
})

test('solution passes and reveals the explanation', async ({ page }) => {
  await openWrite(page)
  await setCode(page, SOLUTION)
  await step(page).getByRole('button', { name: '채점' }).click()
  await expect(step(page).locator('[data-status="pass"]')).toHaveCount(3)
  await expect(step(page).getByText('테스트를 모두 통과했어요')).toBeVisible()
  await expect(step(page).getByText('흔한 오답은 두 가지다')).toBeVisible()
})

test('run shows program output', async ({ page }) => {
  await openWrite(page)
  await step(page).getByRole('button', { name: '실행' }).click()
  await expect(step(page).getByTestId('stdout')).toHaveText('map[]\n')
})

test('compile error shows file:line', async ({ page }) => {
  await openWrite(page)
  await setCode(page, STARTER.replace('return nil', 'return 1'))
  await step(page).getByRole('button', { name: '실행' }).click()
  await expect(step(page).getByTestId('diagnostics')).toContainText(/main\.go:\d+:\d+/)
})

test('infinite loop times out and can rerun', async ({ page }) => {
  await openWrite(page)
  await setCode(page, STARTER.replace('func main() {', 'func main() {\n\tfor {\n\t}'))
  await step(page).getByRole('button', { name: '실행' }).click()
  await expect(step(page).getByText('5초 안에 끝나지 않아 멈췄어요')).toBeVisible({ timeout: 30_000 })
  await setCode(page, STARTER)
  await step(page).getByRole('button', { name: '실행' }).click()
  await expect(step(page).getByTestId('stdout')).toHaveText('map[]\n')
})

test('prepare failure shows retry and recovers', async ({ page, context }) => {
  // 산출물 URL에는 ?sha=...가 붙으므로 glob이 아니라 경로로 고른다. 워커의 요청이라 context에 건다.
  const stdTarGz = (u: URL) => u.pathname.endsWith('/std.tar.gz')
  await context.route(stdTarGz, (r) => r.abort())
  await openWrite(page)
  await expect(step(page).getByText('Go 실행 환경을 받지 못했어요')).toBeVisible({ timeout: 30_000 })
  await context.unroute(stdTarGz)
  await step(page).getByRole('button', { name: '다시 시도' }).click()
  await step(page).getByRole('button', { name: '채점' }).click()
  await expect(step(page).getByTestId('test-result')).toHaveCount(3)
})

test('reset restores the starter', async ({ page }) => {
  await openWrite(page)
  await setCode(page, 'package main\n')
  await step(page).getByRole('button', { name: '코드 초기화' }).click()
  await expect.poll(() => editorText(page)).toBe(STARTER) // 끝 줄바꿈 뒤의 빈 줄도 편집기 한 줄이다
})

test('a panicking answer shows why it failed', async ({ page }) => {
  await openWrite(page)
  await setCode(page, readFileSync(`${FIXTURE}/wrong/1/main.go`, 'utf8'))
  await step(page).getByRole('button', { name: '채점' }).click()
  await expect(step(page).getByText('assignment to entry in nil map').first()).toBeVisible()
})

test('a panic in init shows why every test failed', async ({ page }) => {
  await openWrite(page)
  await setCode(page, SOLUTION.replace('func main() {', 'func init() {\n\tvar m map[string]int\n\tm["a"] = 1\n}\n\nfunc main() {'))
  await step(page).getByRole('button', { name: '채점' }).click()
  await expect(step(page).locator('[data-status="fail"]')).toHaveCount(3)
  await expect(step(page).getByText('assignment to entry in nil map').first()).toBeVisible()
})
