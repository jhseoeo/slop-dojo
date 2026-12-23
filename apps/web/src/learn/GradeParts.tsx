'use client'

import { useTranslations } from 'next-intl'
import Link from 'next/link'
import { useState, type ReactNode } from 'react'
import { Markdown } from '@/markdown/Markdown'
import type { LearnedEvent } from '@/mastery/learned'
import { dexPath } from '@/paths'
import { useLanguage } from './LanguageProvider'

// 서버가 채점하는 단계(리뷰, 조건 쓰기)가 같이 쓰는 조각. 문구는 review 네임스페이스에 있다.

// 답이 열린 뒤의 입력 칸. 잠긴 한 줄 칸은 긴 글의 뒤를 읽을 수 없어서 글 길이만큼 늘린다.
export function LockedAnswer({ id, value }: { id: string; value: string }) {
  return (
    <textarea
      id={id}
      value={value}
      rows={1}
      disabled
      readOnly
      className="block field-sizing-content w-full resize-none rounded-sm border border-rule bg-screen px-2.5 py-1.5 text-sm opacity-70"
    />
  )
}

// 이 코드(또는 이번 일)를 시킨 요청.
export function RequestPanel({ request }: { request: string }) {
  const t = useTranslations('review')
  return (
    // 요청은 라벨 없이 따옴표 인용으로 둔다. 무엇의 요청인지는 지문 첫 문장이 말한다. 화면 낭독기용 이름만 붙인다.
    <blockquote data-request aria-label={t('request')} className="quote text-lg leading-relaxed">
      <Markdown source={request} />
    </blockquote>
  )
}

type Unauthorized = { error: 'E_UNAUTHORIZED' }

// 채점·정답 보기 서버 액션 부르기. 로그인이 풀렸으면 다시 로그인할 링크를, 실패하면 다시 하라는 안내를 띄운다.
export function useGradeSubmit() {
  const [submitting, setSubmitting] = useState(false)
  const [failed, setFailed] = useState<'grade' | 'reveal' | null>(null)
  const [expiredNext, setExpiredNext] = useState<string | null>(null)

  async function submit<R extends object>(call: () => Promise<R | Unauthorized>, onResult: (r: R) => void, kind: 'grade' | 'reveal' = 'grade') {
    setSubmitting(true)
    setFailed(null)
    setExpiredNext(null)
    try {
      const r = await call()
      if ('error' in r) setExpiredNext(window.location.pathname + window.location.search)
      else onResult(r as R)
    } catch {
      setFailed(kind)
    } finally {
      setSubmitting(false)
    }
  }

  return { submitting, failed, expiredNext, submit }
}

export function GradeAlerts({ failed, expiredNext }: { failed: 'grade' | 'reveal' | null; expiredNext: string | null }) {
  const t = useTranslations('review')
  return (
    <>
      {failed && (
        <p role="alert" className="text-sm text-red-pen">
          {t(failed === 'reveal' ? 'revealError' : 'error')}
        </p>
      )}
      {expiredNext && (
        <p role="alert" className="text-sm text-red-pen">
          {t('sessionExpired')}{' '}
          {/* 이 탭을 떠나면 쓰던 글이 사라진다. 새 탭에서 로그인하고 돌아와 다시 제출한다. */}
          <Link href={`/login?next=${encodeURIComponent(expiredNext)}`} target="_blank" className="underline">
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
    <p data-learned className="text-sm text-graphite">
      {learned.map((l) => (
        <span key={l.pitfallId}>{t(`learned.${l.event}`, { name: l.name })}. </span>
      ))}
      <Link href={dexPath(language)} className="underline underline-offset-4 hover:text-ink">
        {t('learned.open')}
      </Link>
    </p>
  )
}

// 채점 뒤 고쳐 쓰는 동안: 남은 것, 다시 제출, 답 보기. 정답을 열면 사라진다.
export function RewriteBar({
  left,
  settled,
  submitting,
  canSubmit,
  onSubmit,
  onReveal,
  children,
}: {
  left: string[]
  settled: boolean
  submitting: boolean
  canSubmit: boolean
  onSubmit: () => void
  onReveal: () => void
  children: ReactNode
}) {
  const t = useTranslations('review')
  return (
    <div data-rewrite className="space-y-3">
      {left.length > 0 && <p className="text-headline-md tabular-nums">{left.join(', ')}</p>}
      {settled && <p className="text-sm text-graphite">{t('rewrite.firstOnly')}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" disabled={!canSubmit || submitting} onClick={onSubmit} className="btn btn-primary">
          {submitting ? t('submitting') : t('rewrite.submit')}
        </button>
        <button type="button" disabled={submitting} onClick={onReveal} className="btn">
          {t('rewrite.reveal')}
        </button>
        {children}
      </div>
    </div>
  )
}
