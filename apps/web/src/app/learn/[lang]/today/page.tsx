import { getLocale, getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import { requirePageUser } from '@/auth/server'
import { getContent } from '@/content/server'
import { getDb } from '@/db/client'
import type { Locale } from '@/i18n/locale'
import { requireOpenLanguage } from '@/language-param'
import { languageName } from '@/languages'
import { RoundSession } from '@/learn/RoundSession'
import { problemSteps } from '@/learn/steps'
import { getReviewAttempts, openReview, outcomesOf } from '@/mastery/repo'
import { learnPath, reviewPath } from '@/paths'

// 복습만 푸는 화면. 문제는 회차 뒤에 덧붙이는 복습과 같은 스케줄러가 고른다 (설계 3.6). 할 복습이 없으면 트랙 화면으로 돌아간다.
export default async function ReviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ lang: string }>
  searchParams: Promise<{ step?: string | string[] }>
}) {
  const language = requireOpenLanguage((await params).lang)
  const { step } = await searchParams
  const resuming = typeof step === 'string'
  const user = await requirePageUser(reviewPath(language, resuming ? step : undefined))
  const ids = await openReview(getDb(), user.id, language, getContent(language), { resuming, now: new Date() })
  if (ids.length === 0) redirect(learnPath(language))
  const attempts = await getReviewAttempts(getDb(), user.id, language)
  const t = await getTranslations('round')

  return (
    <RoundSession
      heading={
        <div className="flex min-w-0 items-baseline gap-x-4">
          <nav aria-label={t('breadcrumb')} className="flex min-w-0 items-baseline gap-2 text-label-md text-graphite">
            <Link href={learnPath(language)} className="hover:text-ink">
              {languageName(language)}
            </Link>
            <span aria-hidden>/</span>
          </nav>
          <h1 className="truncate text-headline-md">{t('todayReview')}</h1>
        </div>
      }
      round={null}
      steps={await problemSteps(language, ids, (await getLocale()) as Locale, { review: true, attempts })}
      next={null}
      initialStep={resuming ? Number(step) : 1}
      before={outcomesOf(getContent(language), attempts)}
    />
  )
}
