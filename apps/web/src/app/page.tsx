import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import type { CSSProperties } from 'react'
import { requirePageUser } from '@/auth/server'
import { Hero } from '@/components/Hero'
import { PageFrame } from '@/components/PageFrame'
import { findRound, getContent } from '@/content/server'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { LANGUAGES, languageName, openLanguage, type LanguageId } from '@/languages'
import { roundLabel } from '@/learn/roundLabel'
import { learnPath } from '@/paths'
import { continueTarget } from '@/progress/continue'
import { getHomeProgress, getLastPosition } from '@/progress/repo'

// 첫 화면 (DESIGN.md Layout 홈): 왼쪽은 무엇을 하는 곳인지 보여 주는 실제 슬롭 한 조각, 오른쪽은 언어 트랙 표.
// 큰 그림은 여러 언어, 첫 출시는 Go만 연다 (설계 4.4). 준비 중인 언어는 보이지만 들어갈 수 없다.
// 진도가 있으면 언어와 상관없이 마지막으로 연 회차를 "이어서 하기"로 띄운다.

export default async function LanguagePicker() {
  const user = await requirePageUser('/')
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('picker')
  const db = getDb()
  const [resume, tracks] = await Promise.all([
    resumeTarget(user.id, locale),
    Promise.all(
      LANGUAGES.map(async (l) => {
        if (l.status !== 'open') return { ...l, done: 0, total: 0 }
        const total = getContent(l.id).curriculum.units.reduce((n, u) => n + u.rounds.length, 0)
        const done = (await getHomeProgress(db, user.id, l.id)).completed.length
        return { ...l, done, total }
      }),
    ),
  ])

  return (
    <PageFrame>
      <div className="grid grid-cols-[minmax(0,7fr)_minmax(340px,5fr)] items-start gap-16">
        <Hero />

        <aside className="space-y-10 pt-2">
          {resume && (
            <div className="space-y-2">
              <h2 className="text-label-md text-graphite">{t('continueLabel')}</h2>
              <Link href={resume.href} className="btn btn-primary w-full justify-between py-3">
                <span>
                  {resume.languageId} · {resume.round}
                </span>
                <span aria-hidden>▸</span>
                <span className="sr-only">{t('continue', { language: resume.language, round: resume.round })}</span>
              </Link>
            </div>
          )}
          <div className="space-y-2">
            <h2 className="text-label-md text-graphite">{t('tracks')}</h2>
            <ul className="border-t border-rule font-mono">
              {tracks.map((l) => (
                <li key={l.id} data-language={l.id} data-status={l.status} className="border-b border-rule">
                  {l.status === 'open' ? (
                    <Link href={learnPath(l.id)} className="track-row group">
                      <span className="text-headline-md" aria-label={l.name}>
                        {l.id}
                      </span>
                      <span className="text-label-md text-graphite tabular-nums">
                        {l.done > 0 ? t('progress', { done: l.done, total: l.total }) : t('start')}
                      </span>
                      <span aria-hidden className="track-meter" style={{ '--p': l.total ? l.done / l.total : 0 } as CSSProperties} />
                    </Link>
                  ) : (
                    <div aria-disabled="true" className="track-row text-graphite">
                      <span className="text-headline-md font-normal opacity-60" aria-label={l.name}>
                        {l.id}
                      </span>
                      <span className="text-label-md">{t('soon')}</span>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </PageFrame>
  )
}

async function resumeTarget(
  userId: string,
  locale: Locale,
): Promise<{ href: string; language: string; languageId: LanguageId; round: string } | null> {
  const last = await getLastPosition(getDb(), userId)
  const language = openLanguage(last?.language)
  if (!last || !language) return null
  const { curriculum, concepts } = getContent(language)
  const target = continueTarget(language, curriculum, last)
  const found = target && findRound(language, target.unitId, target.roundId)
  return target && found
    ? { href: target.href, language: languageName(language), languageId: language, round: roundLabel(found.round, concepts, locale) }
    : null
}
