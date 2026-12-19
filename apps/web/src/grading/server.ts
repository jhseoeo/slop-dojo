// 채점 서버 액션(리뷰, 조건 쓰기)이 같이 쓰는 의존성.
import 'server-only'
import { getContent } from '@/content/server'
import { getDb } from '@/db/client'
import { dailyLimit } from './usage'

export function gradingDeps() {
  return { language: 'go' as const, content: getContent('go'), db: getDb(), limit: dailyLimit(), now: () => new Date() }
}
