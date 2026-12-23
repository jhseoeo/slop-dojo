// 채점기에만 주는 글(gradingNote)은 어느 응답에도 없어야 한다: 페이지, 채점과 "답 보기"의 응답, 답을 연 뒤 새로고침한 페이지.
import { expect, test, type Page } from './fixtures'
import { mark, openReview, reveal, step, submit } from './review-helpers'

test.use({ locale: 'ko-KR' })

const NOTE = /채점기만 읽는 글|For the grader only|gradingNote/

function responses(page: Page): () => Promise<string> {
  const bodies: Promise<string>[] = []
  page.on('response', (r) => bodies.push(r.text().catch(() => ''))) // 옮겨 가는 응답에는 본문이 없다
  return async () => (await Promise.all(bodies)).join('\n')
}

test('no response of a review carries the note for the grader', async ({ page }) => {
  const all = responses(page)
  await openReview(page)
  await mark(page, 18, '[wrong] 바깥 map의 크기를 정해 줘')
  await submit(page)
  await reveal(page)
  await expect(step(page).getByText('안쪽 map은 아무도 만들지 않는다')).toBeVisible()
  await page.reload()
  await expect(page.getByText('4 / 5')).toBeVisible()
  const text = await all()
  expect(text).toContain('안쪽 map은 아무도 만들지 않는다') // 해설은 지나갔다
  expect(text).not.toMatch(NOTE)
})

test('no response of a brief carries the note for the grader', async ({ page }) => {
  const all = responses(page)
  await page.goto('/learn/go/basics/maps?step=5')
  const brief = page.locator('[data-step="brief.nil-map-write.001"]')
  await brief.getByLabel('조건 1', { exact: true }).fill('[wrong] panic을 recover로 넘겨 줘')
  await brief.getByRole('button', { name: '제출', exact: true }).click()
  await brief.getByRole('button', { name: '답 보기' }).click()
  await expect(brief.getByText('안쪽 map을 만들지 않으면 nil map에 써서 panic이 난다.')).toBeVisible()
  await page.reload()
  await expect(page.getByText('5 / 5')).toBeVisible()
  const text = await all()
  expect(text).toContain('안쪽 map을 만들지 않으면 nil map에 써서')
  expect(text).not.toMatch(NOTE)
})
