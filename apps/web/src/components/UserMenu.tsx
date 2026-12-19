'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useEffect, useState } from 'react'
import { authClient } from '@/auth/client'

export function UserMenu({ name, image }: { name: string; image: string | null }) {
  const t = useTranslations('common')
  const router = useRouter()
  const [pending, setPending] = useState(false)

  // 세션 쿠키 연장: 서버 컴포넌트·액션은 쿠키를 쓰지 않으므로 화면을 열 때 인증 라우트로 한 번 확인한다.
  useEffect(() => {
    authClient.getSession().catch(() => {})
  }, [])

  async function logout() {
    setPending(true)
    await authClient.signOut()
    router.replace('/login')
    router.refresh()
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element -- GitHub 아바타, 작은 고정 크기 */}
      {image && <img src={image} width={24} height={24} alt="" className="size-6 rounded-sm" />}
      <span className="max-w-40 truncate text-graphite">{name}</span>
      <button type="button" disabled={pending} onClick={logout} className="rounded-sm px-2 py-1 text-graphite hover:text-ink">
        {t('logout')}
      </button>
    </div>
  )
}
