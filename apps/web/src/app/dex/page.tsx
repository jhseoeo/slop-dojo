import { redirect } from 'next/navigation'
import { requirePageUser } from '@/auth/server'
import { getDb } from '@/db/client'
import { DEFAULT_LANGUAGE, openLanguage } from '@/languages'
import { dexPath } from '@/paths'
import { getLastPosition } from '@/progress/repo'

// 도감은 언어마다 있다. 마지막으로 공부한 언어의 도감으로, 아직 없으면 기본 언어로 보낸다.
export default async function DexIndex() {
  const user = await requirePageUser('/dex')
  const last = await getLastPosition(getDb(), user.id)
  redirect(dexPath(openLanguage(last?.language) ?? DEFAULT_LANGUAGE))
}
