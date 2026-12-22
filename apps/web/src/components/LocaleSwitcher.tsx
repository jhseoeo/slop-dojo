'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { setLocale } from '@/i18n/actions'
import { OPEN_LOCALES } from '@/i18n/locale'

// 연 언어가 하나면 고를 것이 없어서 그리지 않는다 (OPEN_LOCALES).
export function LocaleSwitcher() {
  const t = useTranslations('common')
  const current = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  if (OPEN_LOCALES.length < 2) return null
  return (
    <div role="group" aria-label={t('localeSwitcher')} className="flex gap-0.5">
      {OPEN_LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === current}
          disabled={pending}
          onClick={() =>
            startTransition(async () => {
              await setLocale(l)
              router.refresh()
            })
          }
          className="rounded-sm px-2 py-1 text-graphite hover:text-ink aria-pressed:bg-surface aria-pressed:text-ink"
        >
          {t(`localeName.${l}`)}
        </button>
      ))}
    </div>
  )
}
