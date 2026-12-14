'use client'

import { useLocale, useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useTransition } from 'react'
import { setLocale } from '@/i18n/actions'
import { LOCALES } from '@/i18n/locale'

export function LocaleSwitcher() {
  const t = useTranslations('common')
  const current = useLocale()
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  return (
    <div role="group" aria-label={t('localeSwitcher')} className="flex gap-1 text-sm">
      {LOCALES.map((l) => (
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
          className="rounded-sm px-2 py-1 text-graphite hover:text-ink aria-pressed:bg-page aria-pressed:text-ink"
        >
          {t(`localeName.${l}`)}
        </button>
      ))}
    </div>
  )
}
