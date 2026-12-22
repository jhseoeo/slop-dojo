// 트랙 화면의 할 일(레슨, 다음 복습)과 복습만 푸는 화면. 복습은 하루 뒤에 열리므로 "복습 있음"은 단위 테스트(schedule, mastery-repo)가 본다.
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR', timezoneId: 'Asia/Seoul' })

const todo = (page: Page) => page.locator('[data-todo]')

async function finish(page: Page) {
  await page.goto('/learn/go/basics/maps?step=5')
  await page.getByRole('button', { name: '다음' }).click()
  await expect(page.getByText('레슨 끝', { exact: true })).toBeVisible()
}

test('a new learner sees only the first lesson', async ({ page }) => {
  await page.goto('/learn/go')
  await expect(todo(page).getByRole('link')).toHaveText(['map부터 시작'])
  await expect(page.locator('[data-next-review]')).toHaveCount(0)
})

test('all lessons done without solving anything explains when reviews start', async ({ page }) => {
  await finish(page)
  await expect(async () => {
    await page.goto('/learn/go')
    await expect(todo(page)).toHaveText('레슨에서 문제를 풀면 하루 뒤부터 복습이 열려요.', { timeout: 1000 })
  }).toPass()
})

test('after solving, the next review time is shown and there is nothing to open yet', async ({ page }) => {
  await page.goto('/learn/go/basics/maps?step=2')
  await page.locator('[data-step="quiz.maps.001"]').getByRole('button', { name: '3 0 true 0 false' }).click()
  await finish(page)
  await expect(async () => {
    await page.goto('/learn/go')
    await expect(page.locator('[data-next-review]')).toHaveText(/^지금 할 복습은 없어요\. 다음 복습은 \d+월 \d+일 \(.\) 오[전후] \d+:\d\d에 열려요\.$/, { timeout: 1000 })
  }).toPass()
  await expect(todo(page).getByRole('link')).toHaveCount(0)
  // 할 복습이 없으면 주소로 바로 와도 트랙 화면으로 돌아간다.
  await page.goto('/learn/go/today')
  await expect(page).toHaveURL(/\/learn\/go$/)
})
