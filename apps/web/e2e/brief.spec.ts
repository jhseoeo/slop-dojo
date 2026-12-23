// 조건 쓰기 (설계 구조·지시 4.2). maps 회차 5단계. e2e는 가짜 채점기(PROLANG_GRADER=fake): i번째 줄의 [ok]/[partial]이 조건 i의 판정이다.
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR' })

const step = (page: Page) => page.locator('[data-step="brief.nil-map-write.001"]')
const lineInput = (page: Page, n: number) => step(page).getByLabel(`조건 ${n}`, { exact: true })
const ZERO_VALUE_EXPLANATION = '안쪽 map을 만들지 않으면 nil map에 써서 panic이 난다.'

async function open(page: Page) {
  await page.goto('/learn/go/basics/maps?step=5')
  await expect(page.getByText('5 / 5')).toBeVisible()
  await expect(step(page).getByRole('heading', { name: 'AI에게 맡기기 전에' })).toBeVisible()
}

test('the answer key is not in the page before grading', async ({ page }) => {
  await open(page)
  await expect(step(page).locator('[data-request]')).toContainText('사용자별로 동작 횟수를 세고')
  const html = await page.content()
  expect(html).not.toContain(ZERO_VALUE_EXPLANATION)
  expect(html).not.toContain('처음 보는 사용자의 안쪽 map을 만들어 쓰기')
  await expect(step(page).locator('[data-condition]')).toHaveCount(0)
})

test('empty submit asks for at least one line', async ({ page }) => {
  await open(page)
  await step(page).getByRole('button', { name: '제출', exact: true }).click()
  await expect(step(page).getByRole('alert')).toHaveText('조건을 한 줄 이상 써 주세요')
  await expect(lineInput(page, 1)).toBeFocused()
  await expect(step(page).locator('[data-condition]')).toHaveCount(0)
})

const box = (page: Page, n: number) => step(page).locator(`[data-box="${n}"]`)
const submit = (page: Page) => step(page).getByRole('button', { name: '제출', exact: true }).click()
const resubmit = (page: Page) => step(page).getByRole('button', { name: '다시 제출' }).click()

test('all conditions covered: the key opens with verdicts and explanations', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('[ok] 처음 보는 사용자면 안쪽 map을 make로 만들어 줘')
  await lineInput(page, 2).fill('[ok] 자른 slice는 복사해 줘')
  await submit(page)
  const conditions = step(page).locator('[data-condition]')
  await expect(conditions).toHaveCount(2)
  await expect(conditions.nth(0)).toHaveAttribute('data-verdict', 'covered')
  await expect(conditions.nth(0)).toContainText('맞음')
  await expect(conditions.nth(0)).toContainText('처음 보는 사용자의 안쪽 map을 만들어 쓰기')
  await expect(conditions.nth(0)).toContainText(ZERO_VALUE_EXPLANATION)
  await expect(conditions.nth(1)).toContainText('잘라 낸 slice는 원래 배열을 공유해')
  await expect(lineInput(page, 1)).toBeDisabled()
  await expect(step(page).getByRole('button', { name: /제출/ })).toHaveCount(0)
})

test('almost and missed: rewrite in place without seeing the key', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('[ok] 안쪽 map을 만들어 줘')
  await lineInput(page, 2).fill('[partial] slice 조심해 줘')
  await lineInput(page, 3).fill('빠르게 짜 줘')
  await submit(page)
  await expect(box(page, 1)).toHaveAttribute('data-verdict', 'covered')
  await expect(lineInput(page, 1)).toBeDisabled()
  await expect(box(page, 2)).toHaveAttribute('data-verdict', 'partial')
  await expect(box(page, 2)).toContainText('fake partial')
  await expect(box(page, 3)).toContainText('이 요청에 꼭 적어야 할 조건은 아니에요.')
  await expect(step(page).locator('[data-rewrite]')).toContainText('고쳐 쓸 조건 1개')
  await expect(step(page).locator('[data-rewrite] [data-feedback]')).toHaveCount(0)
  await expect(step(page).getByRole('button', { name: '다시 제출' })).toBeInViewport({ ratio: 1 })
  await expect(step(page).getByRole('button', { name: '다시 제출' })).toBeDisabled()
  await expect(step(page).locator('[data-condition]')).toHaveCount(0)
  expect(await page.content()).not.toContain(ZERO_VALUE_EXPLANATION)

  await lineInput(page, 2).fill('잘 모르겠다') // 다시 써서 또 틀림
  await resubmit(page)
  await expect(step(page).locator('[data-rewrite]')).toContainText('아직 안 적은 조건 1개')
  await expect(step(page).locator('[data-rewrite] [data-feedback]')).toHaveText('지금 적은 말을 AI가 다 지켜도 요청대로 되지 않는 경우가 남아 있어요. 요청을 다시 읽고 어떤 경우인지 찾아보세요.')
  expect(await page.content()).not.toContain('잘라 낸 slice는')
  await expect(box(page, 1)).toHaveAttribute('data-verdict', 'covered')

  await lineInput(page, 2).fill('[ok] 자른 slice는 복사해 줘')
  await resubmit(page)
  await expect(step(page).locator('[data-condition]')).toHaveCount(2)
  await expect(step(page).getByText('다 맞혔어요. 도감에 적힌 횟수와 복습 날짜는 첫 답 그대로예요.')).toBeVisible()
})

test('feedback dropped for telling the answer is replaced by fixed guidance', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('[partial] [quiet] 조심해 줘')
  await submit(page)
  await expect(box(page, 1).locator('[data-feedback]')).toHaveText('이 말만으로는 AI가 무엇을 지켜야 할지 알 수 없어요. 무엇을 어떻게 해 달라고 적어 주세요.')
})

test('show the answer: missed conditions are marked missed', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('[ok] 안쪽 map을 만들어 줘')
  await submit(page)
  await expect(step(page).locator('[data-rewrite]')).toContainText('아직 안 적은 조건 1개')
  await step(page).getByRole('button', { name: '답 보기' }).click()
  const conditions = step(page).locator('[data-condition]')
  await expect(conditions.nth(1)).toHaveAttribute('data-verdict', 'missed')
  await expect(conditions.nth(1)).toContainText('놓침')
  await expect(conditions.nth(1).locator('[data-feedback]')).toHaveText('fake missed') // 답을 열기 전에는 숨긴 글이다
  await expect(step(page).locator('[data-rewrite]')).toHaveCount(0)
})

test('out of AI grading: what was written stays and the answer can be opened', async ({ page }) => {
  await open(page)
  await lineInput(page, 1).fill('하나')
  await submit(page)
  for (const s of ['둘', '셋', '넷']) {
    await expect(step(page).getByRole('button', { name: '다시 제출' })).toBeDisabled()
    await lineInput(page, 1).fill(s)
    await resubmit(page)
  }
  await expect(step(page).getByText('오늘 쓸 수 있는 AI 채점을 다 써서 채점하지 못했어요.', { exact: false })).toBeVisible()
  await expect(lineInput(page, 1)).toHaveValue('넷')
  await step(page).getByRole('button', { name: '답 보기' }).click()
  await expect(step(page).locator('[data-condition]')).toHaveCount(2)
  await expect(lineInput(page, 1)).toHaveValue('넷')
})

test('finishing the brief step finishes the round', async ({ page }) => {
  await open(page)
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
  await expect(page).toHaveURL(/\?step=6$/)
})
