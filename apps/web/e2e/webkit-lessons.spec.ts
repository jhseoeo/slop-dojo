// WebKit(Safari의 엔진)에서만 돈다. 앱 안의 링크로 언어와 레슨을 옮겨 가며 테스트를 이어서 돌려도 화면이 살아 있는지 본다.
// 언어를 옮기면 앞 언어의 실행기를 버린다. 화면을 새로 받지 않으니 버리지 못한 워커와 wasm 메모리는 그대로 쌓인다.
import type { Browser } from '@playwright/test'
import { languageName } from '../src/languages'
import { expect, test, type Page } from './fixtures'

test.use({ locale: 'ko-KR' })

const LESSONS = [
  ['go', '/learn/go/basics/maps'],
  ['typescript', '/learn/typescript/types/erased-types'],
  ['python', '/learn/python/empty/falsy-values'],
] as const
const ROUNDS = 3

async function runVisibleTest(page: Page) {
  const run = page.locator('[data-step]:visible').getByRole('button', { name: '보이는 테스트 실행', exact: true })
  await expect(async () => {
    if ((await run.count()) === 0) await page.getByRole('button', { name: '다음', exact: true }).click({ timeout: 1000 })
    await expect(run).toBeVisible({ timeout: 500 })
  }).toPass({ timeout: 20_000 })
  await run.click()
  await expect(page.getByText('테스트를 모두 통과했어요').first()).toBeVisible()
}

// 우리 코드가 없는 빈 화면도 못 버티면 이 컴퓨터의 WebKit이 고장 난 것이다. macOS의 오디오 서비스가 느려지면(첫 호출에 3초 넘게)
// WebKit이 GPU 프로세스를 되풀이해 끝내다가 10초쯤에 화면까지 닫는다. 이때는 Safari도 어느 사이트에서나 그렇다. Mac을 다시 켜면 낫는다.
async function blankPageDies(browser: Browser): Promise<boolean> {
  const page = await browser.newPage()
  const alive = (async () => {
    for (let i = 0; i < 15; i++) {
      await page.goto(`data:text/html,${i}`)
      await page.waitForTimeout(1000)
    }
    return false
  })().catch(() => true)
  return Promise.race([alive, new Promise<boolean>((resolve) => setTimeout(() => resolve(true), 25_000))])
}

test('running tests lesson after lesson keeps the page alive', async ({ page, playwright }) => {
  try {
    await page.goto('/learn/go')
    for (let i = 0; i < ROUNDS; i++) {
      for (const [language, lesson] of LESSONS) {
        await test.step(`${i + 1} ${language}`, async () => {
          const home = `/learn/${language}`
          if (!page.url().endsWith(home)) await page.locator(`[data-languages] a[href="${home}"]`).click()
          await expect(page).toHaveURL(new RegExp(`${home}$`))
          expect(page.workers()).toHaveLength(0)
          await page.locator(`ol a[href="${lesson}"]`).click()
          await runVisibleTest(page)
          if (language === 'go') expect(page.workers()).toHaveLength(1) // 컴파일러는 레슨에 있는 동안 떠 있다
          await page.getByRole('link', { name: languageName(language), exact: true }).click()
        })
      }
    }
  } catch (e) {
    const fresh = await playwright.webkit.launch()
    const broken = await blankPageDies(fresh)
    if (broken) console.warn('SKIPPED webkit-lessons: WebKit on this computer closes even a blank page. Restart the Mac and run it again.')
    test.skip(broken, 'WebKit on this computer closes even a blank page')
    throw e
  }
})
