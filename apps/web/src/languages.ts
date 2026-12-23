// 학습 언어 목록. 언어에 관한 것(경로, 콘텐츠 번들, DB 행, 실행기)은 모두 여기 id를 쓴다.
// 큰 그림은 여러 언어, 첫 출시는 Go만 연다 (설계 4.4). 'soon'은 고르는 화면에 보이지만 들어갈 수 없다.
// 클라이언트·서버·스크립트가 함께 읽으므로 서버 전용 코드를 넣지 않는다.

type Status = 'open' | 'soon'

const TABLE = [
  { id: 'go', name: 'Go', status: 'open' },
  { id: 'python', name: 'Python', status: 'soon' },
  { id: 'typescript', name: 'TypeScript', status: 'soon' },
  { id: 'rust', name: 'Rust', status: 'soon' },
] as const satisfies readonly { id: string; name: string; status: Status }[]

type Row = (typeof TABLE)[number]
export type Language = { id: Row['id']; name: Row['name']; status: Status }

// 준비 중인 언어를 e2e 서버에서만 연다 (playwright.config.ts). 배포에는 두 값이 없어 위 표 그대로다.
const preview = process.env.PROLANG_E2E === '1' ? (process.env.PROLANG_PREVIEW_LANGUAGES ?? '').split(',') : []

export const LANGUAGES: readonly Language[] = TABLE.map((l) => (preview.includes(l.id) ? { ...l, status: 'open' } : l))
export type LanguageId = Language['id']

export const LANGUAGE_IDS: readonly LanguageId[] = LANGUAGES.map((l) => l.id)

export function isLanguageId(v: unknown): v is LanguageId {
  return typeof v === 'string' && (LANGUAGE_IDS as readonly string[]).includes(v)
}

export function getLanguage(id: LanguageId): Language {
  return LANGUAGES.find((l) => l.id === id)!
}

// 들어갈 수 있는 언어면 그 id, 아니면(모르는 값, 준비 중) null.
export function openLanguage(v: unknown): LanguageId | null {
  return isLanguageId(v) && getLanguage(v).status === 'open' ? v : null
}

export function languageName(id: LanguageId): string {
  return getLanguage(id).name
}

// 첫 화면에 둘 언어 (아직 고른 적 없을 때, 옛 주소를 옮길 때).
export const DEFAULT_LANGUAGE: LanguageId = 'go'
