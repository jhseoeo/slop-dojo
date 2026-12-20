// test fixture 세 가지. 브라우저는 기본으로 auth.setup.ts가 저장한 개발용 계정 쿠키를 들고 시작한다(playwright.config.ts).
// - authedTest: 그 저장된 개발용 계정 그대로. 진도가 테스트끼리 섞여도 되는 화면 확인용.
// - test: 테스트마다 새 사용자로 가입한다(개발·e2e에서만 켜지는 이메일 가입, Global Constraints). 진도·하루 채점 한도가
//   테스트끼리 섞이지 않게 하려고 저장된 계정을 쓰지 않는다. 가입 응답이 세션 쿠키를 새 사용자 것으로 덮는다.
// - anonTest: 쿠키 없이, 로그아웃 상태로 시작한다.
import { randomUUID } from 'node:crypto'
import { expect, test as base } from '@playwright/test'

export { expect }
export type { Page } from '@playwright/test'
export const authedTest = base
export const anonTest = base.extend({
  storageState: async ({}, use) => {
    await use({ cookies: [], origins: [] })
  },
})

export const test = base.extend<{ user: { email: string } }>({
  user: [
    async ({ page, baseURL }, use) => {
      const email = `e2e-${randomUUID()}@example.test`
      // page.request는 브라우저 컨텍스트와 쿠키를 같이 쓴다. Better Auth는 POST의 Origin을 확인한다.
      const r = await page.request.post('/api/auth/sign-up/email', {
        data: { email, password: 'e2e-password-123', name: 'E2E' },
        headers: { origin: baseURL! },
      })
      expect(r.ok(), await r.text()).toBe(true)
      await use({ email })
    },
    { auto: true },
  ],
})
