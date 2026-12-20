import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { Hero } from '@/components/Hero'
import { PageFrame } from '@/components/PageFrame'
import { findRound, getContent } from '@/content/server'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { LANGUAGES, languageName, openLanguage } from '@/languages'
import { roundLabel } from '@/learn/roundLabel'
import { learnPath } from '@/paths'
import { continueTarget } from '@/progress/continue'
import { getHomeProgress, getLastPosition } from '@/progress/repo'

// 첫 화면 (DESIGN.md Layout 홈): 무엇을 하는 곳인지 말하고 그 아래 주 버튼 하나와 언어 트랙 한 줄, 그 아래 실제 리뷰 문제 하나.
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

  const open = tracks.filter((l) => l.status === 'open')
  const soon = tracks.filter((l) => l.status !== 'open')
  const first = open[0]

  return (
    <PageFrame>
      <Hero
        actions={
          <div className="space-y-5">
            {resume ? (
              <Link href={resume.href} className="btn btn-primary">
                {t('continue', { language: resume.language, round: resume.round })}
              </Link>
            ) : (
              first && (
                <Link href={learnPath(first.id)} className="btn btn-primary">
                  {t('begin', { language: first.name })}
                </Link>
              )
            )}
            <ul className="flex flex-wrap items-baseline gap-x-8 gap-y-2 text-sm">
              {open.map((l) => (
                <li key={l.id} data-language={l.id} data-status={l.status} className="flex items-baseline gap-2">
                  <Link href={learnPath(l.id)} aria-label={l.name} className="font-mono text-ink underline decoration-rule underline-offset-4 hover:decoration-ink">
                    {l.id}
                  </Link>
                  <span className="text-graphite tabular-nums">
                    {l.done > 0 ? t('progress', { done: l.done, total: l.total }) : t('start', { total: l.total })}
                  </span>
                </li>
              ))}
              {soon.length > 0 && (
                <li data-soon className="text-graphite">
                  {t('soon')}:{' '}
                  {soon.map((l, i) => (
                    <span key={l.id}>
                      <span data-language={l.id} data-status={l.status} aria-label={l.name} className="font-mono">
                        {l.id}
                      </span>
                      {i < soon.length - 1 && ', '}
                    </span>
                  ))}
                </li>
              )}
            </ul>
          </div>
        }
      />
    </PageFrame>
  )
}

async function resumeTarget(
  userId: string,
  locale: Locale,
): Promise<{ href: string; language: string; round: string } | null> {
  const last = await getLastPosition(getDb(), userId)
  const language = openLanguage(last?.language)
  if (!last || !language) return null
  const { curriculum, concepts } = getContent(language)
  const target = continueTarget(language, curriculum, last)
  const found = target && findRound(language, target.unitId, target.roundId)
  return target && found
    ? { href: target.href, language: languageName(language), round: roundLabel(found.round, concepts, locale) }
    : null
}
