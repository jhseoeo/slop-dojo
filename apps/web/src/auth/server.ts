// 서버에서 쓰는 인증 인스턴스. 처음 쓸 때 만든다 (빌드가 모듈을 읽을 때 DB·비밀값이 없어도 되게).
import 'server-only'
import { getDb } from '@/db/client'
import { createAuth, readAuthEnv, type Auth } from './config'

let auth: Auth | undefined

export function getAuth(): Auth {
  return (auth ??= createAuth(getDb(), readAuthEnv()))
}
