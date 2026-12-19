// 언어별 브라우저 실행기. 지금은 Go만 있다. 새 언어는 LanguageRunner(@prolang/go-runner의 types.ts)를 구현해 여기 붙인다.
import { GoRunner, type LanguageRunner } from '@prolang/go-runner'
import type { LanguageId } from '@/languages'

const GO_ARTIFACTS_URL = process.env.NEXT_PUBLIC_GO_ARTIFACTS_URL ?? '/artifacts/go1.27.4/'

export function createRunner(language: LanguageId): LanguageRunner {
  switch (language) {
    case 'go':
      return new GoRunner({ artifactsBaseUrl: GO_ARTIFACTS_URL })
    default:
      throw Object.assign(new Error(`no runner for ${language}`), { code: 'E_INTERNAL' })
  }
}
