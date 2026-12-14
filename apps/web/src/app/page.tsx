import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { findRound, getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { roundLabel } from '@/learn/roundLabel'
import { continueTarget } from '@/progress/continue'
import { getHomeProgress } from '@/progress/repo'

// 단원 목록. 권장 순서대로 번호를 붙이지만 어느 회차든 바로 열 수 있다 (설계 3.6 자유 이동).
export default async function Home() {
  const user = await requirePageUser('/')
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('home')
  const { curriculum, concepts } = getContent()
  const progress = await getHomeProgress(getDb(), user.id)
  const done = new Set(progress.completed)
  const target = continueTarget(curriculum, progress.last)
  const targetRound = target && findRound(target.unitId, target.roundId)
  let n = 0
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-balance">{t('title')}</h1>
        <p className="text-zinc-500">{t('intro')}</p>
      </header>
      {target && targetRound && (
        <Link
          href={target.href}
          className="block rounded-lg bg-zinc-900 px-5 py-4 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
        >
          {t('continue', { round: roundLabel(targetRound.round, concepts, locale) })}
        </Link>
      )}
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
                  <span className="w-6 text-right text-sm text-zinc-400 tabular-nums">{++n}</span>
                  <span className="min-w-0 flex-1">{roundLabel(r, concepts, locale)}</span>
                  {done.has(`${u.id}/${r.id}`) && (
                    <span role="img" aria-label={t('completed')} className="text-emerald-600">
                      ✓
                    </span>
                  )}
                </Link>
              </li>
            ))}
          </ol>
        </section>
      ))}
    </div>
  )
}
