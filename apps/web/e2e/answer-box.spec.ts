// 지시와 조건을 쓰는 칸: 글 길이만큼 늘어나지만 한 칸에 한 줄이다.
import { expect, test, type Page } from './fixtures'
import { line, reveal, step, submit, unlock } from './review-helpers'

test.use({ locale: 'ko-KR' })

const LONG = '여러 곳에서 동시에 불러도 괜찮도록 이 줄 앞에서 락을 걸고 끝나면 풀어 줘. '.repeat(4).trim()
const box = (page: Page) => step(page).getByRole('textbox', { name: '18번 줄 지시', exact: true })
const height = (page: Page) => box(page).evaluate((e) => e.getBoundingClientRect().height)
const cut = (page: Page) => box(page).evaluate((e) => e.scrollHeight > e.clientHeight)

async function open(page: Page) {
  await page.goto('/learn/go/basics/maps?step=4')
  await unlock(page)
  await line(page, 18).click()
}

test('the box grows with the text and shrinks back, before and after grading', async ({ page }) => {
  await open(page)
  const one = await height(page)
  expect(one).toBe(34)
  await box(page).fill('짧은 글')
  expect(await height(page)).toBe(one)
  await box(page).fill(`[wrong] ${LONG}`)
  const tall = await height(page)
  expect(tall).toBeGreaterThan(one + 30)
  expect(await cut(page)).toBe(false)
  // 밑의 코드 줄은 칸 아래로 밀리고 겹치지 않는다.
  const bottom = (l: ReturnType<typeof line>) => l.evaluate((e) => e.getBoundingClientRect().bottom)
  expect(await line(page, 19).evaluate((e) => e.getBoundingClientRect().top)).toBeGreaterThanOrEqual(await bottom(box(page)))
  await submit(page)
  await expect(step(page).locator('[data-hint="rightLine"]')).toBeVisible()
  expect(await height(page)).toBe(tall) // 고쳐 쓰는 칸
  await box(page).fill('짧은 글')
  expect(await height(page)).toBe(one)
  await box(page).fill(`[wrong] ${LONG}`)
  await reveal(page)
  await expect(box(page)).toBeDisabled()
  expect(await cut(page)).toBe(false)
})

test('Enter adds no line and submits nothing, also while composing Hangul', async ({ page }) => {
  await open(page)
  const posts: string[] = []
  page.on('request', (r) => r.method() === 'POST' && posts.push(r.url()))
  await box(page).fill('락을 ')
  await box(page).press('Enter')
  await box(page).press('Shift+Enter')
  await expect(box(page)).toHaveValue('락을 ')

  // 조합 중인 글자를 Enter로 확정한다. 조합이 끝난 글자만 남고 빈칸이나 줄바꿈이 붙지 않는다.
  const cdp = await page.context().newCDPSession(page)
  for (const text of ['ㄱ', '거', '걸']) await cdp.send('Input.imeSetComposition', { text, selectionStart: text.length, selectionEnd: text.length })
  await expect(box(page)).toHaveValue('락을 걸')
  const enter = { key: 'Enter', code: 'Enter' }
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyDown', ...enter, windowsVirtualKeyCode: 229 })
  await cdp.send('Input.insertText', { text: '걸' })
  await cdp.send('Input.dispatchKeyEvent', { type: 'keyUp', ...enter, windowsVirtualKeyCode: 13 })
  await expect(box(page)).toHaveValue('락을 걸')
  await page.keyboard.press('Enter') // 맥의 한글 입력기는 확정한 뒤에 Enter를 한 번 더 보내기도 한다
  await page.keyboard.type('어')
  await expect(box(page)).toHaveValue('락을 걸어')
  await expect(box(page)).toBeFocused()
  expect(posts).toEqual([])
})

test('pasted line breaks become spaces, the 200 limit holds and undo works', async ({ page }) => {
  await open(page)
  const paste = async (text: string) => {
    await page.evaluate((text) => {
      const a = document.body.appendChild(Object.assign(document.createElement('textarea'), { value: text }))
      a.select()
      document.execCommand('copy')
      a.remove()
    }, text)
    await box(page).focus()
    await page.keyboard.press('ControlOrMeta+v')
  }
  await box(page).fill('앞뒤')
  await box(page).press('ArrowLeft')
  await paste('하나\n  둘\n\n셋')
  await expect(box(page)).toHaveValue('앞하나 둘 셋뒤')
  await page.keyboard.type('X') // 커서는 붙여 넣은 글 바로 뒤다
  await expect(box(page)).toHaveValue('앞하나 둘 셋X뒤')
  await page.keyboard.press('ControlOrMeta+z')
  await page.keyboard.press('ControlOrMeta+z')
  await expect(box(page)).toHaveValue('앞뒤')
  await box(page).fill('')
  await paste('가\n나'.repeat(100))
  expect((await box(page).inputValue()).length).toBe(200)
})

test('typing at the bottom edge keeps the caret in view, in a narrow window too', async ({ page }) => {
  await page.setViewportSize({ width: 1100, height: 500 })
  await open(page)
  await box(page).evaluate((e) => {
    const column = e.closest('[data-scroll]')!
    column.scrollTop += e.getBoundingClientRect().bottom - column.getBoundingClientRect().bottom
  })
  await box(page).focus()
  await page.keyboard.type(LONG.slice(0, 150))
  await expect(box(page)).toBeInViewport({ ratio: 0.99 })
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
})

test('Tab still leaves the box, and it keeps its name and help text', async ({ page }) => {
  await open(page)
  await submit(page)
  await expect(box(page)).toBeFocused()
  await expect(box(page)).toHaveAccessibleDescription('AI에게 보낼 지시를 한 줄 써 주세요')
  await expect(box(page)).toHaveAttribute('aria-invalid', 'true')
  await page.keyboard.press('Shift+Tab')
  await expect(step(page).getByRole('button', { name: '지우기' })).toBeFocused()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  await expect(line(page, 19)).toBeFocused()
})
