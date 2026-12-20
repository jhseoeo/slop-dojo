// AI 채점 화면. e2e는 가짜 채점기(PROLANG_GRADER=fake)와 하루 한도 3으로 돈다 (playwright.config.ts).
import type { BrowserContext } from '@playwright/test'
import { expect, test, type Page } from './fixtures'
import { line, mark, openReview, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

test('partial and good-catch verdicts with feedback', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[partial] 여기서 panic')
  await mark(page, 32, '[good] 무언가')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  await expect(line(page, 32)).toHaveAttribute('data-state', 'neutral')
  await expect(step(page).getByText('노린 곳 아님', { exact: true })).toBeVisible()
  await expect(step(page).getByText('fake partial')).toBeVisible()
  await expect(step(page).getByText('거의', { exact: true })).toBeVisible()
})

test('grader failure falls back to line grading', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[fail] x')
  await submit(page)
  await expect(step(page).getByText('AI 채점이 실패해서 줄 위치로만 채점했어요.')).toBeVisible()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  await expect(step(page).getByText('거의', { exact: true }).first()).toBeVisible()
})

test('fourth grading of the day falls back to lines', async ({ page }) => {
  for (let i = 0; i < 4; i++) {
    await openReview(page)
    await mark(page, 18, '[partial] x')
    await submit(page)
    await expect(step(page).getByRole('status')).toBeVisible()
  }
  await expect(step(page).getByText('오늘 쓸 수 있는 AI 채점을 다 썼어요', { exact: false })).toBeVisible()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
})

test('expired session on submit shows login link', async ({ page, context }) => {
  await openReview(page)
  await mark(page, 18, 'x')
  await context.clearCookies()
  await submit(page)
  const alert = step(page).getByRole('alert')
  await expect(alert).toContainText('로그인이 풀렸어요')
  await expect(alert.getByRole('link', { name: '로그인' })).toHaveAttribute('href', /^\/login\?next=%2Flearn%2Fgo%2Fbasics%2Fmaps/)
})

// 쿠키는 남았는데 서버 쪽 세션이 끝난 경우 (실제 만료·다른 곳에서 로그아웃).
async function endSessionKeepCookie(page: Page, context: BrowserContext, baseURL: string) {
  const saved = await context.cookies()
  const r = await page.request.post('/api/auth/sign-out', { headers: { origin: baseURL } })
  expect(r.ok()).toBe(true)
  await context.addCookies(saved)
}

test('server-side ended session on submit shows login link', async ({ page, context, baseURL }) => {
  await openReview(page)
  await mark(page, 18, 'x')
  await endSessionKeepCookie(page, context, baseURL!)
  await submit(page)
  const alert = step(page).getByRole('alert')
  await expect(alert).toContainText('로그인이 풀렸어요')
  await expect(alert.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login?next=%2Flearn%2Fgo%2Fbasics%2Fmaps%3Fstep%3D4')
  await expect(page).toHaveURL(/\/learn\/go\/basics\/maps\?step=4$/)
})

test('reload with an ended session keeps the step in next', async ({ page, context, baseURL }) => {
  await openReview(page)
  await endSessionKeepCookie(page, context, baseURL!)
  await page.reload()
  await expect(page).toHaveURL(/\/login\?next=%2Flearn%2Fgo%2Fbasics%2Fmaps%3Fstep%3D4$/)
})
