// 로그인 필수 (설계 7). 세션 쿠키가 있는지만 본다. 진짜 세션 확인은 페이지와 서버 액션이 한다.
import { getSessionCookie } from 'better-auth/cookies'
import { NextResponse, type NextRequest } from 'next/server'

export function proxy(request: NextRequest) {
  if (getSessionCookie(request)) return NextResponse.next()
  // 서버 액션 요청은 보내지 않는다: 액션이 직접 세션을 보고 "로그인이 풀렸다"를 값으로 알린다.
  // 여기서 /login으로 돌리면 액션 호출이 깨져 일반 오류로만 보인다.
  if (request.headers.has('next-action')) return NextResponse.next()
  const url = new URL('/login', request.url)
  url.searchParams.set('next', request.nextUrl.pathname + request.nextUrl.search)
  return NextResponse.redirect(url)
}

export const config = {
  // 로그인 없이 열리는 경로: 로그인 화면, 인증 API, Next 정적 파일, 실행기 산출물, 개발용 실행기 확인 페이지.
  matcher: ['/((?!login|api/auth|_next|artifacts|favicon\\.ico|runner-check).*)'],
}
