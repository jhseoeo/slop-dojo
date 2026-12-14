// 서버에서 쓰는 인증 인스턴스. 처음 쓸 때 만든다 (빌드가 모듈을 읽을 때 DB·비밀값이 없어도 되게).
import 'server-only'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { getDb } from '@/db/client'
import { createAuth, readAuthEnv, type Auth } from './config'

let auth: Auth | undefined

export function getAuth(): Auth {
  return (auth ??= createAuth(getDb(), readAuthEnv()))
}

export type SessionUser = { id: string; name: string; image: string | null }

export async function getUser(): Promise<SessionUser | null> {
  const s = await getAuth().api.getSession({ headers: await headers() })
  return s ? { id: s.user.id, name: s.user.name, image: s.user.image ?? null } : null
}

// 서버 액션용. 로그인하지 않았으면 E_UNAUTHORIZED.
export async function requireUser(): Promise<SessionUser> {
  const user = await getUser()
  if (!user) throw new Error('E_UNAUTHORIZED')
  return user
}

// 페이지용. 쿠키는 있지만 세션이 끝난 경우 proxy를 지나오므로 여기서 다시 막는다.
export async function requirePageUser(next: string): Promise<SessionUser> {
  const user = await getUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`)
  return user
}
