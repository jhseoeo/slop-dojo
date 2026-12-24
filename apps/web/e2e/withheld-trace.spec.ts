// 틀린 지시의 채점 글이 정답을 말해서 가려졌을 때 따라가 볼 상황이 그 자리에 나온다. 답을 내기 전의 페이지에는 그 글이 없고, 답을 열면 가려진 글로 바뀐다.
import { expect, test } from './fixtures'

test.use({ locale: 'ko-KR' })

const ID = 'review.falsy-values.001'
const SITUATION = '이틀 묵는 예약의'

test('a withheld wrong answer gets a situation to follow', async ({ page }) => {
  await page.goto('/learn/python/empty/falsy-values?step=4')
  const step = page.locator(`[data-step="${ID}"]`)
  const feedback = step.locator('[data-feedback]')
  const press = (name: string) => step.getByRole('button', { name, exact: true }).click()
  await press('요금에서 할인율만큼 뺀다')
  await step.locator('[data-code-column] [data-line="14"]').click()
  expect(await page.content()).not.toContain(SITUATION)

  const box = step.getByLabel('14번 줄 지시')
  await box.fill('[partial] [quiet] 할인을 고쳐 줘')
  await press('제출')
  await expect(feedback).toHaveText('이 지시만으로는 AI가 무엇을 바꿔야 할지 알 수 없어요. 바꿀 것이나 그렇게 되는 이유를 적어 주세요.')

  await box.fill('[wrong] [quiet] 할인율을 반올림해 줘')
  await press('다시 제출')
  await expect(feedback).toHaveText('이대로 시켜도 요청대로 되지 않아요. 지시대로 고친 코드를 따라가면서 생각해 보세요. 이틀 묵는 예약의 discount_percent가 0이에요. 얼마를 내나요?')
  await expect(feedback.locator('code')).toHaveText(['discount_percent', '0'])

  await press('답 보기')
  await expect(feedback).toHaveText('hidden wrong 14')
})
