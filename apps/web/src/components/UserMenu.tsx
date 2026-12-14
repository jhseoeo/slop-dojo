'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/auth/client'

export function UserMenu({ name, image }: { name: string; image: string | null }) {
  const t = useTranslations('common')
  const router = useRouter()
  const [pending, setPending] = useState(false)

  async function logout() {
    setPending(true)
    await authClient.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <div className="flex min-w-0 items-center gap-2 text-sm">
      {/* eslint-disable-next-line @next/next/no-img-element -- GitHub 아바타, 작은 고정 크기 */}
      {image && <img src={image} width={24} height={24} alt="" className="size-6 rounded-full" />}
      <span className="max-w-40 truncate">{name}</span>
      <button type="button" disabled={pending} onClick={logout} className="rounded px-2 py-1 text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100">
        {t('logout')}
      </button>
    </div>
  )
}
