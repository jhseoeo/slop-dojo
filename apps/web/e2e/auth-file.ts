// 저장한 로그인 상태(쿠키) 파일. git에 넣지 않는다 (.gitignore).
// 쿠키는 포트를 가리지 않으므로 e2e 서버(:3100, 메모리 DB)와 dev 서버(:3000, .data/pglite)의 세션을 다른 파일에 둔다.
import path from 'node:path'

export function authFile(dev: boolean): string {
  return path.join(import.meta.dirname, '..', 'playwright', '.auth', dev ? 'dev.json' : 'e2e.json')
}
