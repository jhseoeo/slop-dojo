import type { TsRunner } from '../src/index.ts'

declare global {
  // demo/main.ts가 노출하고 e2e 테스트가 page.evaluate로 부른다.
  var runner: TsRunner
}
