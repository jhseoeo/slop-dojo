import { getLocale, getTranslations } from 'next-intl/server'
import { requirePageUser } from '@/auth/server'
import { getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { getSkills } from '@/mastery/repo'
import { MASTERY } from '@/mastery/rules'

// 함정 도감 (설계 3.8). 잡은 적 없음 → 이름만, 처음 잡으면 카드가 열리고, 마스터하면 카드가 바뀐다.
export default async function DexPage() {
  const user = await requirePageUser('/dex')
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('dex')
  const { pitfalls } = getContent()
  const skills = new Map((await getSkills(getDb(), user.id)).filter((s) => s.kind === 'pitfall').map((s) => [s.tagId, s]))
  const stateOf = (id: string) => {
    const s = skills.get(id)
    return s?.masteredAt ? 'mastered' : s && s.count > 0 ? 'caught' : 'locked'
  }
  const caught = pitfalls.filter((p) => stateOf(p.id) !== 'locked').length
  const mastered = pitfalls.filter((p) => stateOf(p.id) === 'mastered').length

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-balance">{t('title')}</h1>
        <p className="text-zinc-500">{t('intro', { needed: MASTERY.needed })}</p>
        <p className="font-semibold tabular-nums">{t('summary', { caught, total: pitfalls.length, mastered })}</p>
      </header>
      <ul className="grid grid-cols-2 gap-4">
        {pitfalls.map((p) => {
          const state = stateOf(p.id)
          const count = Math.min(skills.get(p.id)?.count ?? 0, MASTERY.needed)
          return (
            <li
              key={p.id}
              data-pitfall={p.id}
              data-state={state}
              className={`space-y-2 rounded-lg border-2 p-4 ${
                state === 'locked'
                  ? 'border-dashed border-zinc-200 text-zinc-400 dark:border-zinc-800'
                  : state === 'mastered'
                    ? 'border-amber-400 bg-amber-50 dark:border-amber-600 dark:bg-amber-950/40'
                    : 'border-zinc-300 dark:border-zinc-700'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <h2 className="font-semibold">{pickText(p.name, locale)}</h2>
                {state === 'mastered' && (
                  <span className="shrink-0 rounded bg-amber-400 px-2 py-0.5 text-xs font-semibold text-amber-950">{t('mastered')}</span>
                )}
              </div>
              {state === 'locked' ? (
                <p className="text-sm">{t('locked')}</p>
              ) : (
                <>
                  <p className="text-sm text-zinc-600 dark:text-zinc-400">{pickText(p.summary, locale)}</p>
                  <p className="flex items-center gap-1.5 text-sm tabular-nums" aria-label={t('progressLabel', { count, needed: MASTERY.needed })}>
                    {Array.from({ length: MASTERY.needed }, (_, i) => (
                      <span
                        key={i}
                        aria-hidden
                        className={`size-2.5 rounded-full ${i < count ? 'bg-emerald-500' : 'bg-zinc-200 dark:bg-zinc-700'}`}
                      />
                    ))}
                    <span aria-hidden className="ml-1 text-zinc-500">
                      {count}/{MASTERY.needed}
                    </span>
                  </p>
                </>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
