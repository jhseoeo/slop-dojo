// 틀린 답을 낸 뒤 "이 코드가 언제 어긋나는지 보기". 확인용 TypeScript 문제 하나에만 예시가 있다.
import { expect, test } from './fixtures'

test.use({ locale: 'ko-KR' })
test.setTimeout(60_000)

const ID = 'review.erased-types.001'
const SITUATION = 'Mina의 회원 정보를 넘기고 돌려받은 글을 본다.'
const OUT = '{"id":7,"name":"Mina","joinedOn":"2026-03-02","email":"m@a.kr","passwordHash":"x1"}'

test('a wrong answer opens the example, and nothing of it is on the page before', async ({ page }) => {
  const sent: string[] = []
  page.on('response', async (r) => {
    if (/html|x-component/.test(r.headers()['content-type'] ?? '')) sent.push(await r.text().catch(() => ''))
  })
  await page.goto('/learn/typescript/types/erased-types?step=4')
  const s = page.locator(`[data-step="${ID}"]`)
  const press = (name: string) => s.getByRole('button', { name, exact: true }).click()
  const box = s.getByLabel('15번 줄 지시')
  const open = s.getByRole('button', { name: '이 코드가 언제 어긋나는지 보기' })
  await press('회원 object를 통째로 JSON으로 바꾼다')
  await s.locator('[data-code-column] [data-line="15"]').click()

  // AI가 채점하지 못한 답은 아직 첫 답이 아니라 예시도 없다.
  await box.fill('[fail] x')
  await press('제출')
  await expect(s.getByText('AI 채점이 실패해서 줄 위치로만 채점했어요.')).toBeVisible()
  await expect(open).toHaveCount(0)
  await page.waitForLoadState('networkidle')
  // 채점 응답에는 charset이 없어 한글이 깨져 읽힌다. 예시와 함께 가는 파일 이름으로 본다.
  const has = (word: string) => sent.some((t) => t.includes(word))
  expect([has('PublicProfile'), has('profile.test.ts')]).toEqual([true, false])

  await box.fill('[wrong] 이름을 바꿔 줘')
  await press('다시 제출')
  await open.click()
  const example = s.locator('[data-example]')
  await expect(example).toContainText(SITUATION, { timeout: 30_000 })
  await expect(example.locator('pre')).toHaveText([OUT])
  await expect(example.getByText('이 코드는 이럴 때 어긋나요')).toBeFocused() // 누른 버튼이 사라졌으니 결과에서 이어 읽는다
  await expect(open).toHaveCount(0)
  expect(has('profile.test.ts')).toBe(true)

  // 또 틀려도 열어 둔 예시는 남는다. 맞히면 사라지고, 도감은 첫 답 그대로다.
  await box.fill('[partial] 새 object')
  await press('다시 제출')
  await expect(s.locator('[data-code-column] [data-line="15"]')).toHaveAttribute('data-state', 'partial')
  await expect(example).toContainText(SITUATION)
  await box.fill('[ok] 이름과 가입일만 넣은 새 object를 만들어 줘')
  await press('다시 제출')
  await expect(s.locator('[data-code-column] [data-line="15"]')).toHaveAttribute('data-state', 'correct')
  await expect(s.locator('[data-examples]')).toHaveCount(0)
  await expect(s.locator('[data-learned]')).toHaveCount(0)
})

test('opening the answer puts the example away', async ({ page }) => {
  await page.goto('/learn/typescript/types/erased-types?step=4')
  const s = page.locator(`[data-step="${ID}"]`)
  const press = (name: string) => s.getByRole('button', { name, exact: true }).click()
  await press('회원 object를 통째로 JSON으로 바꾼다')
  await s.locator('[data-code-column] [data-line="8"]').click()
  await s.getByLabel('8번 줄 지시').fill('[wrong] x')
  await press('제출')
  await expect(s.locator('[data-examples]')).toBeVisible()
  await press('답 보기')
  await expect(s.locator('[data-model-instruction]')).toBeVisible()
  await expect(s.locator('[data-examples]')).toHaveCount(0)
})
