import { toNextJsHandler } from 'better-auth/next-js'
import { getAuth } from '@/auth/server'

// 모듈을 읽을 때가 아니라 요청이 올 때 인증 인스턴스를 만든다.
export function GET(req: Request) {
  return toNextJsHandler(getAuth()).GET(req)
}

export function POST(req: Request) {
  return toNextJsHandler(getAuth()).POST(req)
}
