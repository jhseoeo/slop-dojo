import { getLocale, getTranslations } from 'next-intl/server'
import { requirePageUser } from '@/auth/server'
import { PageFrame } from '@/components/PageFrame'
import { getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { languageName } from '@/languages'
import { getSkills } from '@/mastery/repo'
import { MASTERY } from '@/mastery/rules'
import { dexPath } from '@/paths'

// 도감 (설계 3.8, 구조 슬라이스 3·7장). 밑구조와 관례 두 칸으로 나눈다. 잡은 적 없음 → 이름만, 처음 잡으면 카드가 열리고, 마스터하면 카드가 바뀐다.
// 언어마다 따로다.
export default async function DexPage({ params }: { params: Promise<{ lang: string }> }) {
  const language = requireOpenLanguage((await params).lang)
  const user = await requirePageUser(dexPath(language))
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('dex')
  const name = languageName(language)
  const { pitfalls } = getContent(language)
  const skills = new Map((await getSkills(getDb(), user.id, language)).filter((s) => s.kind === 'pitfall').map((s) => [s.tagId, s]))
  const stateOf = (id: string) => {
    const s = skills.get(id)
    return s?.masteredAt ? 'mastered' : s && s.count > 0 ? 'caught' : 'locked'
  }
  const caught = pitfalls.filter((p) => stateOf(p.id) !== 'locked').length
  const mastered = pitfalls.filter((p) => stateOf(p.id) === 'mastered').length

  return (
    <PageFrame>
    <div className="space-y-10">
      <header className="space-y-3">
        <p className="font-mono text-label-md text-graphite" aria-label={name}>
          {language}
        </p>
        <h1 className="text-headline-lg">{t('title')}</h1>
        <p className="max-w-prose text-graphite">{t('intro', { language: name, needed: MASTERY.needed })}</p>
        <p className="font-mono text-label-md tabular-nums">{t('summary', { caught, total: pitfalls.length, mastered })}</p>
      </header>
      {(['structure', 'idiom'] as const).map((kind) => {
        const items = pitfalls.filter((p) => p.kind === kind)
        if (items.length === 0) return null
        return (
          <section key={kind} data-kind={kind} className="space-y-3">
            <h2 className="text-headline-md">{t(kind, { language: name })}</h2>
            <ul className="grid grid-cols-3 gap-3">
              {items.map((p) => {
              const state = stateOf(p.id)
              const count = Math.min(skills.get(p.id)?.count ?? 0, MASTERY.needed)
              return (
                <li
                  key={p.id}
                  data-pitfall={p.id}
                  data-state={state}
                  className={`space-y-2 rounded-md border p-4 ${
                    state === 'locked' ? 'border-dashed border-rule text-graphite' : state === 'mastered' ? 'border-jade bg-surface' : 'border-rule bg-surface'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-headline-md">{pickText(p.name, locale)}</h3>
                    {state === 'mastered' && (
                      <span className="stamp shrink-0 [animation:none]">{t('mastered')}</span>
                    )}
                  </div>
                  {state === 'locked' ? (
                    <p className="text-sm">{t('locked')}</p>
                  ) : (
                    <>
                      <p className="text-sm text-graphite">{pickText(p.summary, locale)}</p>
                      <p className="flex items-center gap-1.5 text-sm tabular-nums" aria-label={t('progressLabel', { count, needed: MASTERY.needed })}>
                        {Array.from({ length: MASTERY.needed }, (_, i) => (
                          <span
                            key={i}
                            aria-hidden
                            className={`h-1.5 w-4 ${i < count ? 'bg-jade' : 'bg-rule'}`}
                          />
                        ))}
                        <span aria-hidden className="ml-1 text-graphite">
                          {count}/{MASTERY.needed}
                        </span>
                      </p>
                    </>
                  )}
                </li>
              )
            })}
            </ul>
          </section>
        )
      })}
    </div>
    </PageFrame>
  )
}
