import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'
import { DEFAULT_LANGUAGE, LANGUAGE_IDS } from './src/languages.ts'

// 언어가 주소에 들어가기 전의 회차 주소 /learn/<unit>/<round>(운영에 링크가 남아 있다)를 /learn/go/<unit>/<round>로 보낸다.
// 첫 칸이 언어 id면 새 주소(/learn/<lang>/<unit>)라서 건드리지 않는다. 쿼리(?step=)는 Next가 그대로 붙인다.
const notLanguage = `(?!(?:${LANGUAGE_IDS.join('|')})/)[^/]+`

const config: NextConfig = {
  // runner와 언어별 실행기는 빌드하지 않은 TypeScript를 내보낸다 (packages/go-runner/README.md "앱에 붙일 때").
  transpilePackages: ['@prolang/runner', '@prolang/go-runner', '@prolang/ts-runner', '@prolang/py-runner'],
  // PGlite는 wasm과 데이터 파일을 직접 읽으므로 번들하지 않는다.
  serverExternalPackages: ['@electric-sql/pglite'],
  // TypeScript와 Python 실행기 파일은 주소에 sha256이 붙는다 (packages/{ts,py}-runner/src/artifacts.ts). 내용이 바뀌면 주소도 바뀌니 다시 묻지 않는다.
  async headers() {
    return ['ts', 'py'].map((runner) => ({
      source: `/artifacts/${runner}:version/:file`,
      has: [{ type: 'query' as const, key: 'sha' }],
      headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
    }))
  },
  async redirects() {
    return [
      {
        source: `/learn/:unitId(${notLanguage})/:roundId`,
        destination: `/learn/${DEFAULT_LANGUAGE}/:unitId/:roundId`,
        permanent: true,
      },
    ]
  },
}

export default createNextIntlPlugin('./src/i18n/request.ts')(config)
