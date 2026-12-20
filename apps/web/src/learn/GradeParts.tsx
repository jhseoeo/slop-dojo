'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState } from 'react'
import { Markdown } from '@/markdown/Markdown'
import type { LearnedEvent } from '@/mastery/learned'
import { dexPath } from '@/paths'
import { useLanguage } from './LanguageProvider'

// 서버가 채점하는 단계(리뷰, 조건 쓰기)가 같이 쓰는 조각. 문구는 review 네임스페이스에 있다.

// 이 코드(또는 이번 일)를 시킨 요청.
export function RequestPanel({ request }: { request: string }) {
  const t = useTranslations('review')
  return (
    <figure data-request className="space-y-2">
      <figcaption className="text-sm text-graphite">{t('request')}</figcaption>
      <blockquote className="text-lg leading-relaxed">
        <Markdown source={request} />
      </blockquote>
    </figure>
  )
}

type Unauthorized = { error: 'E_UNAUTHORIZED' }

// 채점 서버 액션 부르기. 로그인이 풀렸으면 다시 로그인할 링크를, 실패하면 다시 제출하라는 안내를 띄운다.
export function useGradeSubmit() {
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState(false)
  const [expiredNext, setExpiredNext] = useState<string | null>(null)

  async function submit<R extends object>(call: () => Promise<R | Unauthorized>, onResult: (r: R) => void) {
    setSubmitting(true)
    setFailed(false)
    setExpiredNext(null)
    try {
      const r = await call()
      if ('error' in r) setExpiredNext(window.location.pathname + window.location.search)
      else onResult(r as R)
    } catch {
      setFailed(true)
    } finally {
      setSubmitting(false)
    }
  }

  return { submitting, failed, expiredNext, submit }
}

export function GradeAlerts({ failed, expiredNext }: { failed: boolean; expiredNext: string | null }) {
  const t = useTranslations('review')
  return (
    <>
      {failed && (
        <p role="alert" className="text-sm text-red-pen">
          {t('error')}
        </p>
      )}
      {expiredNext && (
        <p role="alert" className="text-sm text-red-pen">
          {t('sessionExpired')}{' '}
          <Link href={`/login?next=${encodeURIComponent(expiredNext)}`} className="underline">
            {t('login')}
          </Link>
        </p>
      )}
    </>
  )
}

// 이번 채점으로 도감이 바뀐 함정.
export function LearnedBanner({ learned }: { learned: LearnedEvent[] }) {
  const t = useTranslations('review')
  const language = useLanguage()
  if (learned.length === 0) return null
  return (
    <div data-learned className="flex items-center gap-3 rounded-md border border-jade bg-jade-tint px-4 py-3">
      <ul className="flex-1 space-y-1 font-semibold">
        {learned.map((l) => (
          <li key={l.pitfallId}>{t(`learned.${l.event}`, { name: l.name })}</li>
        ))}
      </ul>
      <Link href={dexPath(language)} className="text-sm underline">
        {t('learned.open')}
      </Link>
    </div>
  )
}
