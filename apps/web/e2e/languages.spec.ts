// 여러 언어 구조 (설계 4.4): 첫 화면은 언어 고르기, Go만 열려 있다. 언어가 없던 옛 주소는 /learn/go/...로 옮긴다.
import { anonTest, expect, test } from './fixtures'

anonTest.use({ locale: 'ko-KR' })
test.use({ locale: 'ko-KR' })

test('picker shows Go open and coming-soon languages that cannot be entered', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('AI 시대의 언어 공부는 쓰기보다 읽기다')
  const go = page.locator('[data-language="go"]')
  await expect(go).toHaveAttribute('data-status', 'open')
  await expect(go.getByRole('link', { name: 'Go' })).toHaveAttribute('href', '/learn/go')
  const python = page.locator('[data-language="python"]')
  await expect(python).toHaveAttribute('data-status', 'soon')
  await expect(python).toContainText('python')
  await expect(page.locator('[data-soon]')).toContainText('준비 중')
  await expect(python.getByRole('link')).toHaveCount(0)
  await expect(page.getByRole('link', { name: /이어서 하기/ })).toHaveCount(0) // 새 사용자
  await go.getByRole('link').click()
  await expect(page).toHaveURL(/\/learn\/go$/)
  await expect(page.getByRole('heading', { name: '기초' })).toBeVisible()
})

test('soon and unknown languages are 404', async ({ page }) => {
  for (const path of ['/learn/python', '/learn/python/basics/maps', '/dex/python', '/learn/cobol', '/dex/cobol']) {
    const r = await page.goto(path)
    expect(r?.status(), path).toBe(404)
  }
})

test('old round URL redirects permanently to /learn/go/... and keeps the step', async ({ page }) => {
  const r = await page.request.get('/learn/basics/maps?step=2', { maxRedirects: 0 })
  expect(r.status()).toBe(308)
  expect(r.headers().location).toBe('/learn/go/basics/maps?step=2')
  await page.goto('/learn/basics/maps?step=2')
  await expect(page).toHaveURL(/\/learn\/go\/basics\/maps\?step=2$/)
  await expect(page.getByText('2 / 5')).toBeVisible()
})

test('a language-shaped two-segment path is not treated as an old URL', async ({ page }) => {
  const r = await page.goto('/learn/go/basics')
  expect(r?.status()).toBe(404)
  expect(new URL(page.url()).pathname).toBe('/learn/go/basics')
})

test('/dex redirects to the Go dex', async ({ page }) => {
  await page.goto('/dex')
  await expect(page).toHaveURL(/\/dex\/go$/)
  await expect(page.getByRole('heading', { name: '도감', exact: true })).toBeVisible()
})

anonTest('old round URL keeps working through login', async ({ page }) => {
  await page.goto('/learn/basics/maps')
  await expect(page).toHaveURL(/\/login\?next=%2Flearn%2Fgo%2Fbasics%2Fmaps$/)
})

anonTest('landing sample: a wrong line says so, the right line opens the structure and the instruction', async ({ page }) => {
  await page.goto('/login')
  const sample = page.locator('[data-hero-sample]')
  await sample.locator('[data-line="3"]').click()
  await expect(sample.getByText('이 줄은 아니에요')).toBeVisible()
  await sample.locator('[data-line="2"]').click()
  await expect(sample.getByText('잡았다')).toBeVisible()
  await expect(sample.getByText('슬라이스는 배열 위의 창')).toBeVisible()
  await expect(sample.getByText('이 줄은 아니에요')).toHaveCount(0)
})
