import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { requirePageUser } from '@/auth/server'
import { LanguageLinks, otherOpenLanguages } from '@/components/LanguageLinks'
import { PageFrame } from '@/components/PageFrame'
import { findRound, getContent } from '@/content/server'
import { pickText } from '@/content/text'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { LANGUAGES, languageName, type LanguageId } from '@/languages'
import { NextReview } from '@/learn/NextReview'
import { roundLabel } from '@/learn/roundLabel'
import { getReviewStatus, getRoundOutcomes, storedRoundExtras } from '@/mastery/repo'
import { learnPath, reviewPath, roundPath } from '@/paths'
import { continueTarget } from '@/progress/continue'
import { getHomeProgress } from '@/progress/repo'
import { resumeStep } from '@/progress/results'

// 한 언어의 단원 목록. 권장 순서대로 번호를 붙이지만 어느 회차든 바로 열 수 있다 (설계 3.6 자유 이동).
export default async function UnitList({ params }: { params: Promise<{ lang: string }> }) {
  const language = requireOpenLanguage((await params).lang)
  const user = await requirePageUser(learnPath(language))
  const locale = (await getLocale()) as Locale
  const t = await getTranslations('home')
  const content = getContent(language)
  const { curriculum, concepts } = content
  const now = new Date()
  const reviewOf = (l: LanguageId) => getReviewStatus(getDb(), user.id, l, getContent(l), now)
  const [progress, review, otherDue] = await Promise.all([
    getHomeProgress(getDb(), user.id, language),
    reviewOf(language),
    Promise.all(otherOpenLanguages(language).map(async (l) => [l, (await reviewOf(l)).due] as const)),
  ])
  const done = new Set(progress.completed)
  const { last } = progress
  const open = last && !last.completed ? findRound(language, last.unitId, last.roundId)?.round : undefined
  if (last && open) {
    const at = [getDb(), user.id, language, content, last.unitId, last.roundId] as const
    const [extras, outcomes] = await Promise.all([storedRoundExtras(...at), getRoundOutcomes(...at)])
    last.step = resumeStep([open.card, ...open.practice, ...open.assessment, ...extras], last.step, (id) => Object.hasOwn(outcomes, id))
  }
  const target = continueTarget(language, curriculum, progress)
  const targetRound = target && findRound(language, target.unitId, target.roundId)
  const total = curriculum.units.reduce((n, u) => n + u.rounds.length, 0)
  let n = 0
  const soon = LANGUAGES.filter((l) => l.status !== 'open')
  const firstUnit = curriculum.units.find((u) => u.rounds.length > 0)
  const firstRound = firstUnit?.rounds[0]
  const first = firstUnit && firstRound ? { unit: firstUnit, round: firstRound } : null
  const lesson = targetRound
    ? { href: target.href, label: t('continue', { round: roundLabel(targetRound.round, concepts, locale) }) }
    : first && !progress.last
      ? { href: roundPath(language, first.unit.id, first.round.id), label: t('begin', { round: roundLabel(first.round, concepts, locale) }) }
      : null
  const allDone = progress.last !== null && !lesson
  const targetKey = target ? `${target.unitId}/${target.roundId}` : null
  return (
    <PageFrame narrow>
      <div className="space-y-10">
        <header className="space-y-2">
          <div className="flex items-baseline gap-5">
            <h1 className="text-headline-lg">{languageName(language)}</h1>
            <LanguageLinks current={language} path={learnPath} due={Object.fromEntries(otherDue)} />
          </div>
          <p className="text-graphite tabular-nums">{t('progress', { done: done.size, total })}</p>
        </header>
        {/* 할 일: 레슨이 남았으면 레슨이, 다 끝냈으면 복습이 주 버튼이다. 할 복습이 없으면 다음 복습 시각을 알린다. */}
        <div data-todo className="space-y-3">
          <div className="flex flex-wrap gap-3">
            {lesson && (
              <Link href={lesson.href} className="btn btn-primary">
                {lesson.label}
              </Link>
            )}
            {review.due > 0 && (
              <Link href={reviewPath(language)} className={`btn ${lesson ? '' : 'btn-primary'}`}>
                {t('review', { n: review.due })}
              </Link>
            )}
          </div>
          {review.due === 0 && review.nextAt && <NextReview at={review.nextAt.toISOString()} />}
          {review.due === 0 && !review.nextAt && allDone && <p className="text-graphite">{t('noReviewYet')}</p>}
        </div>
        {curriculum.units.length === 0 && <p>{t('empty')}</p>}
        {curriculum.units.map((u) => (
          <section key={u.id} className="space-y-3">
            <h2 className="text-headline-md">{pickText(u.title, locale)}</h2>
            <ol className="border-t border-rule">
              {u.rounds.map((r) => {
                const key = `${u.id}/${r.id}`
                const isDone = done.has(key)
                return (
                  <li key={r.id} className="border-b border-rule">
                    <Link
                      href={roundPath(language, u.id, r.id)}
                      data-next={key === targetKey || undefined}
                      className="round-row"
                    >
                      <span className="w-8 shrink-0 text-right font-mono text-label-md text-graphite tabular-nums">{++n}</span>
                      <span className="min-w-0 flex-1">{roundLabel(r, concepts, locale)}</span>
                      {isDone && (
                        <span role="img" aria-label={t('completed')} className="text-label-md text-jade">
                          {t('completed')}
                        </span>
                      )}
                    </Link>
                  </li>
                )
              })}
            </ol>
          </section>
        ))}
        {/* 레슨이 하나뿐이면 목록이 덜 불러와진 것처럼 보여서 이것이 전부라고 말한다. */}
        {total === 1 && (
          <p data-only-lesson className="text-graphite">
            {t('onlyLesson', { language: languageName(language) })}
          </p>
        )}
        {soon.length > 0 && (
          <p data-soon className="text-sm text-graphite">
            {t('soon', {
              // 영어는 "A, B, and C"로 잇는다. 한국어는 쉼표만 쓴다("및"은 딱딱하다).
              languages: locale === 'en' ? new Intl.ListFormat('en', { type: 'conjunction' }).format(soon.map((l) => l.name)) : soon.map((l) => l.name).join(', '),
            })}
          </p>
        )}
      </div>
    </PageFrame>
  )
}
