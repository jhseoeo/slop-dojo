// 언어별 브라우저 실행기. 새 언어는 LanguageRunner(@prolang/runner의 types.ts)를 구현해 여기 붙인다.
import { GoRunner } from '@prolang/go-runner'
import type { LanguageRunner } from '@prolang/runner'
import { TsRunner } from '@prolang/ts-runner'
import type { LanguageId } from '@/languages'
import { lazyRunner } from './lazy'

const GO_ARTIFACTS_URL = process.env.NEXT_PUBLIC_GO_ARTIFACTS_URL ?? '/artifacts/go1.27.4/'
// 아래 둘은 packages/{ts,py}-runner/scripts/build.ts가 빌드 때 public/artifacts에 넣고 사이트에서 바로 준다. 압축해 1MB와 7MB쯤이다.
const TS_ARTIFACTS_URL = '/artifacts/ts6.0.3/'
const PY_ARTIFACTS_URL = '/artifacts/py314.0.8/'

export function createRunner(language: LanguageId): LanguageRunner {
  switch (language) {
    case 'go':
      return new GoRunner({ artifactsBaseUrl: GO_ARTIFACTS_URL })
    case 'typescript':
      return new TsRunner({ artifactsBaseUrl: TS_ARTIFACTS_URL })
    case 'python':
      return lazyRunner(language, async () => new (await import('@prolang/py-runner')).PyRunner({ artifactsBaseUrl: PY_ARTIFACTS_URL }))
    default:
      throw Object.assign(new Error(`no runner for ${language}`), { code: 'E_INTERNAL' })
  }
}
