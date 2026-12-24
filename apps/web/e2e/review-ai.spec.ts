// AI 채점 화면. e2e는 가짜 채점기(PROLANG_GRADER=fake)와 하루 한도 3으로 돈다 (playwright.config.ts).
import type { BrowserContext } from '@playwright/test'
import { expect, test, type Page } from './fixtures'
import { line, mark, openReview, resubmit, reveal, step, submit } from './review-helpers'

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
  await expect(step(page).getByText('지시 거의', { exact: true })).toBeVisible()
})

test('feedback dropped for telling the answer is replaced by fixed guidance', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[partial] [quiet] 여기서 panic')
  await submit(page)
  await expect(step(page).locator('[data-feedback]')).toHaveText('이 지시만으로는 AI가 무엇을 바꿔야 할지 알 수 없어요. 바꿀 것이나 그렇게 되는 이유를 적어 주세요.')
  // 바꿀 것을 적은 "거의"에는 무엇을 바꿀지 모르겠다고 하지 않고, 답과 비교해 보라고 한다.
  await step(page).getByLabel('18번 줄 지시').fill('[partial] [quiet] [change] 안쪽 map을 만들어 줘')
  await resubmit(page)
  await expect(step(page).locator('[data-feedback]')).toHaveText('AI 채점이 맞다고 하지 않은 지시예요. 채점이 틀렸을 수도 있어요. 고칠 데가 없어 보이면 "답 보기"를 눌러 예시 지시와 비교해 보세요.')
  await expect(line(page, 18).locator('[data-note]')).toHaveText('줄 맞음 지시 거의')
  await expect(step(page).locator('[data-hint]')).toHaveCount(0)
  await step(page).getByLabel('18번 줄 지시').fill('[wrong] [quiet] 락을 걸어 줘')
  await resubmit(page)
  await expect(step(page).locator('[data-feedback]')).toContainText('이대로 시켜도 요청대로 되지 않아요. 요청을 다시 읽고')
  // 답을 열면 내가 쓴 지시가 남아 있고 예시 지시가 보인다. 안내 자리에는 숨겼던 피드백이 나온다.
  await reveal(page)
  await expect(step(page).locator('[data-model-instruction]')).toBeVisible()
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveValue('[wrong] [quiet] 락을 걸어 줘')
  await expect(step(page).locator('[data-feedback]')).toHaveText('hidden wrong 18')
})

// 채점이 틀린 지시를 맞다고 할 때가 있어서, 맞음을 받은 뒤에도 내 지시와 예시 지시를 비교할 수 있어야 한다.
test('after "맞음" the sample instruction is shown next to what was written', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '안쪽 map을 만들어 줘')
  await submit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).locator('[data-model-instruction]')).toBeInViewport()
  await expect(step(page).getByLabel('18번 줄 지시')).toHaveValue('안쪽 map을 만들어 줘')
  await expect(step(page).getByLabel('18번 줄 지시')).toBeInViewport()
})

test('grader failure falls back to line grading', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[fail] x')
  await submit(page)
  await expect(step(page).getByText('AI 채점이 실패해서 줄이 맞는지만 봤어요.')).toBeVisible()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  await expect(line(page, 18).locator('[data-note]')).toHaveText('줄 맞음') // 채점하지 못한 지시에는 판정이 없다
  // 쓴 글은 그대로 있고, 고쳐서 다시 내면 첫 답으로 센다 (AI가 채점한 적이 없다).
  const input = step(page).getByLabel('18번 줄 지시')
  await expect(input).toHaveValue('[fail] x')
  await expect(step(page).locator('[data-hint="ungraded"]')).toBeVisible()
  await expect(step(page).getByText('첫 답 그대로예요', { exact: false })).toHaveCount(0)
  await input.fill('안쪽 map이 nil이라 panic')
  await resubmit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
  await expect(step(page).locator('[data-learned]')).toBeVisible()
})

test('fourth grading of the day falls back to lines', async ({ page }) => {
  await openReview(page)
  await mark(page, 18, '[partial] x')
  await submit(page)
  const input = step(page).getByLabel('18번 줄 지시')
  for (let i = 2; i <= 4; i++) {
    await expect(step(page).getByRole('button', { name: '다시 제출' })).toBeDisabled()
    await input.fill(`[partial] x${i}`)
    await resubmit(page)
  }
  await expect(step(page).getByText('오늘 쓸 수 있는 AI 채점을 다 써서 줄이 맞는지만 봤어요', { exact: false })).toBeVisible()
  await expect(line(page, 18)).toHaveAttribute('data-state', 'partial')
  // 한도에 걸려도 쓴 글이 남고, 답은 볼 수 있다.
  await expect(input).toHaveValue('[partial] x4')
  await reveal(page)
  await expect(step(page).locator('[data-model-instruction]')).toBeVisible()
  await expect(input).toHaveValue('[partial] x4')
})

test('losing the connection keeps what was written', async ({ page, context }) => {
  await openReview(page)
  await mark(page, 18, '[partial] 처음')
  await submit(page)
  const input = step(page).getByLabel('18번 줄 지시')
  await input.fill('다시 쓴 지시')
  await context.setOffline(true)
  await resubmit(page)
  await expect(step(page).getByRole('alert')).toHaveText('채점하지 못했어요. 다시 제출해 주세요.')
  await expect(input).toHaveValue('다시 쓴 지시')
  await reveal(page)
  await expect(step(page).getByRole('alert')).toHaveText('답을 불러오지 못했어요. 다시 눌러 주세요.')
  await context.setOffline(false)
  await resubmit(page)
  await expect(line(page, 18)).toHaveAttribute('data-state', 'correct')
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
