import type { NextConfig } from 'next'

const config: NextConfig = {
  // go-runner는 빌드하지 않은 TypeScript를 내보낸다 (packages/go-runner/README.md "앱에 붙일 때").
  transpilePackages: ['@prolang/go-runner'],
}

export default config
