'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useSyncExternalStore } from 'react'
import type { Locale } from '@/i18n/locale'
import { formatReviewTime } from './reviewTime'

const never = () => () => {}

// 다음 복습 시각 한 줄. 시간대는 브라우저만 알아서 서버에서는 자리만 잡아 둔다.
export function NextReview({ at }: { at: string }) {
  const t = useTranslations('home')
  const locale = useLocale() as Locale
  const inBrowser = useSyncExternalStore(never, () => true, () => false)
  return (
    <p data-next-review className="min-h-6 text-graphite tabular-nums">
      {inBrowser && t('nextReview', { time: formatReviewTime(at, locale) })}
    </p>
  )
}
