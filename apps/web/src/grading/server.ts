// 채점 서버 액션(리뷰, 조건 쓰기)이 같이 쓰는 의존성.
import 'server-only'
import { getContent } from '@/content/server'
import { getDb } from '@/db/client'
import { openLanguage, type LanguageId } from '@/languages'
import { dailyLimit } from './usage'

// language는 클라이언트가 보낸 값이다. 열린 언어가 아니면 E_BAD_INPUT.
export function gradingDeps(language: unknown): { language: LanguageId; content: ReturnType<typeof getContent>; db: ReturnType<typeof getDb>; limit: number; now: () => Date } {
  const lang = openLanguage(language)
  if (!lang) throw new Error('E_BAD_INPUT')
  return { language: lang, content: getContent(lang), db: getDb(), limit: dailyLimit(), now: () => new Date() }
}
