import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { getContent } from '@/content/server'
import { pickText } from '@/content/text'
import type { Locale } from '@/i18n/locale'
import { roundLabel } from '@/learn/roundLabel'

// 단원 목록. 권장 순서대로 번호를 붙이지만 어느 회차든 바로 열 수 있다 (설계 3.6 자유 이동).
export default async function Home() {
  await requirePageUser('/')
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('home')
  const { curriculum, concepts } = getContent()
  let n = 0
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-balance">{t('title')}</h1>
        <p className="text-zinc-500">{t('intro')}</p>
      </header>
      {curriculum.units.length === 0 && <p>{t('empty')}</p>}
      {curriculum.units.map((u) => (
        <section key={u.id} className="space-y-3">
          <h2 className="text-xl font-semibold">{pickText(u.title, locale)}</h2>
          <ol className="space-y-2">
            {u.rounds.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/learn/${u.id}/${r.id}`}
                  className="flex items-center gap-3 rounded-lg border border-zinc-200 px-4 py-3 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900"
                >
                  <span className="w-6 text-right text-sm text-zinc-400">{++n}</span>
                  <span>{roundLabel(r, concepts, locale)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
