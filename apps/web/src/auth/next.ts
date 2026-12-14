// 로그인 뒤 돌아갈 주소. 같은 사이트 경로만 받는다 (열린 리다이렉트 막기).
export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return '/'
  return raw
}
