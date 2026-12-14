import type { NextConfig } from 'next'
import createNextIntlPlugin from 'next-intl/plugin'

const config: NextConfig = {
  // go-runner는 빌드하지 않은 TypeScript를 내보낸다 (packages/go-runner/README.md "앱에 붙일 때").
  transpilePackages: ['@prolang/go-runner'],
  // PGlite는 wasm과 데이터 파일을 직접 읽으므로 번들하지 않는다.
  serverExternalPackages: ['@electric-sql/pglite'],
}

export default createNextIntlPlugin('./src/i18n/request.ts')(config)
