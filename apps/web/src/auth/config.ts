// Better Auth 설정. DB와 환경값을 받아 만드는 함수로 둬서 테스트가 메모리 DB로 만들 수 있게 한다.
import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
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

// 운영(개발용 로그인 꺼짐)에서는 빠진 값이 있으면 바로 실패한다. 조용히 기본값으로 뜨면 로그인 때에야 깨진다.
export function readAuthEnv(env: NodeJS.ProcessEnv = process.env): AuthEnv {
  const devLogin = env.NODE_ENV === 'development' || env.PROLANG_E2E === '1'
  if (!devLogin) {
    for (const key of ['BETTER_AUTH_SECRET', 'BETTER_AUTH_URL', 'GITHUB_CLIENT_ID', 'GITHUB_CLIENT_SECRET'] as const) {
      if (!env[key]) throw new Error(`${key} is required`)
    }
  }
  const github =
    env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
      ? { clientId: env.GITHUB_CLIENT_ID, clientSecret: env.GITHUB_CLIENT_SECRET }
      : undefined
  return {
    baseURL: env.BETTER_AUTH_URL ?? 'http://localhost:3000',
    secret: env.BETTER_AUTH_SECRET ?? DEV_SECRET,
    github,
    devLogin,
  }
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
    // nextCookies 플러그인은 쓰지 않는다: 서버 액션 안에서 끝난 세션의 쿠키를 지우면 Next가 페이지를 다시 그려
    // 로그인 화면으로 튕기고, 액션은 "로그인이 풀렸다"를 알리지 못한다. 로그인·로그아웃은 모두 /api/auth 라우트가
    // 쿠키를 쓰고, 세션 연장은 UserMenu가 /api/auth/get-session을 불러 한다.
  })
}

export type Auth = ReturnType<typeof createAuth>
