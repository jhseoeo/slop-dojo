import type { GoRunner } from '../src/index'

declare global {
  // demo/main.ts가 노출하고 e2e 테스트가 page.evaluate로 부른다.
  // eslint-disable-next-line no-var
  var runner: GoRunner
}
