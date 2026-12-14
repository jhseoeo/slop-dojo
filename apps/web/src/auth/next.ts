// 로그인 뒤 돌아갈 주소. 같은 사이트 경로만 받는다 (열린 리다이렉트 막기).
// 브라우저는 URL의 탭·줄바꿈을 지우고 \를 /로 읽으므로("/\t/evil" → "//evil") 그런 글자가 있으면 거절하고,
// URL로 파싱해 출처가 바뀌지 않는지 한 번 더 본다.
const BASE = 'http://prolang.invalid'

export function safeNext(raw: string | null | undefined): string {
  if (!raw || !raw.startsWith('/') || /[\x00-\x1f\x7f\\]/.test(raw)) return '/'
  let u: URL
  try {
    u = new URL(raw, BASE)
  } catch {
    return '/'
  }
  if (u.origin !== BASE) return '/'
  // 점 경로를 정리하면 "/.//evil" → "//evil"이 될 수 있으므로 돌려줄 값을 다시 본다.
  const out = u.pathname + u.search + u.hash
  return out.startsWith('//') ? '/' : out
}
