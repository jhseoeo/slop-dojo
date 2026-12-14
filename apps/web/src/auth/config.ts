// Better Auth 설정. DB와 환경값을 받아 만드는 함수로 둬서 테스트가 메모리 DB로 만들 수 있게 한다.
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { nextCookies } from 'better-auth/next-js'
import type { Db } from '../db/client.ts'
import * as authSchema from '../db/auth-schema.ts'

export type AuthEnv = {
  baseURL: string
  secret: string
  github?: { clientId: string; clientSecret: string }
  // 이메일·비밀번호 로그인(개발용 버튼과 e2e). 운영에서는 꺼져 있어야 한다.
  devLogin: boolean
}

const DEV_SECRET = 'prolang-dev-secret-not-for-production-000'

export function readAuthEnv(env: NodeJS.ProcessEnv = process.env): AuthEnv {
  const devLogin = env.NODE_ENV === 'development' || env.PROLANG_E2E === '1'
  const secret = env.BETTER_AUTH_SECRET ?? (devLogin ? DEV_SECRET : undefined)
  if (!secret) throw new Error('BETTER_AUTH_SECRET is required')
  const github =
    env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET }
      : undefined
  return { baseURL: env.BETTER_AUTH_URL ?? 'http://localhost:3000', secret, github, devLogin }
}

export function createAuth(db: Db, env: AuthEnv) {
  return betterAuth({
    baseURL: env.baseURL,
    secret: env.secret,
    database: drizzleAdapter(db, { provider: 'pg', schema: authSchema }),
    socialProviders: env.github ? { github: env.github } : {},
    emailAndPassword: { enabled: env.devLogin },
    // e2e는 테스트마다 가입하므로 가입 횟수 제한에 걸린다.
    rateLimit: { enabled: !env.devLogin },
    // GitHub 로그인을 취소하거나 실패하면 기본 오류 페이지 대신 로그인 화면으로 돌아온다.
    onAPIError: { errorURL: '/login' },
    plugins: [nextCookies()],
  })
}

export type Auth = ReturnType<typeof createAuth>
