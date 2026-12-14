// 로그인된 새 사용자로 시작하는 test. 개발·e2e에서만 켜지는 이메일 가입으로 만든다(Global Constraints).
import { randomUUID } from 'node:crypto'
import { expect, test as base } from '@playwright/test'

export { expect }
export type { Page } from '@playwright/test'
export const anonTest = base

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
