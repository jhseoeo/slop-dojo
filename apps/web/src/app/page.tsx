import { redirect } from 'next/navigation'
import { requirePageUser } from '@/auth/server'
import { getDb } from '@/db/client'
import { LANGUAGES, openLanguage } from '@/languages'
import { learnPath } from '@/paths'
import { getLastPosition } from '@/progress/repo'

// 로그인한 사용자의 첫 화면은 마지막으로 공부한 언어의 레슨 목록이다. 피치와 예시 문제는 로그인 전 화면(/login)에만 둔다.
// 언어 목록은 레슨 목록 위의 한 줄로 보인다 (DESIGN.md Layout).
export default async function Home() {
  const user = await requirePageUser('/')
  const last = await getLastPosition(getDb(), user.id)
  const language = openLanguage(last?.language) ?? LANGUAGES.find((l) => l.status === 'open')!.id
  redirect(learnPath(language))
}
