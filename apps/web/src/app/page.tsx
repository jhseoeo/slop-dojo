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
  const { curriculum, concepts } = getContent('go')
  const progress = await getHomeProgress(getDb(), user.id, 'go')
  const done = new Set(progress.completed)
  const target = continueTarget('go', curriculum, progress.last)
  const targetRound = target && findRound('go', target.unitId, target.roundId)
  let n = 0
  return (
    <div className="space-y-8">
      <header className="space-y-2">
        <h1 className="text-headline-lg text-balance">{t('title')}</h1>
        <p className="text-graphite">{t('intro')}</p>
      </header>
      {target && targetRound && (
        <Link
          href={target.href}
          className="block rounded-lg bg-ink px-5 py-4 text-label-md text-surface transition-colors hover:bg-ink/85"
        >
          {t('continue', { round: roundLabel(targetRound.round, concepts, locale) })}
        </Link>
      )}
      {curriculum.units.length === 0 && <p>{t('empty')}</p>}
      {curriculum.units.map((u) => (
        <section key={u.id} className="space-y-3">
          <h2 className="text-headline-md">{pickText(u.title, locale)}</h2>
          <ol className="space-y-2">
            {u.rounds.map((r) => (
              <li key={r.id}>
                <Link
                  href={`/learn/${u.id}/${r.id}`}
                  className="flex items-center gap-3 rounded-lg border border-rule bg-surface px-4 py-3 transition-colors hover:border-graphite"
                >
                  <span className="w-6 text-right text-sm text-graphite tabular-nums">{++n}</span>
                  <span className="min-w-0 flex-1">{roundLabel(r, concepts, locale)}</span>
                  {done.has(`${u.id}/${r.id}`) && (
                    <span role="img" aria-label={t('completed')} className="text-jade">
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
