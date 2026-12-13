import { expect, test } from '@playwright/test'

// Next.js 번들러가 실행기의 워커를 묶을 수 있는지, next start가 산출물을 그대로 보내는지 확인한다.

test('runs hello world on next start', async ({ page }) => {
  await page.goto('/runner-check')
  await page.click('#run')
  await expect(page.getByTestId('result')).toContainText('"stdout": "hi\\n"')
  await expect(page.getByTestId('prepare')).toHaveText('ready')
})

test('test() grades with hidden tests', async ({ page }) => {
  await page.goto('/runner-check')
  await page.click('#test')
  await expect(page.getByTestId('result')).toContainText('"allPassed": true')
})

test('std.tar.gz is served without content-encoding', async ({ request }) => {
  const r = await request.get('/artifacts/go1.27.4/std.tar.gz', { headers: { 'accept-encoding': 'gzip, br' } })
  expect(r.ok()).toBe(true)
  expect(r.headers()['content-encoding']).toBeUndefined()
})
