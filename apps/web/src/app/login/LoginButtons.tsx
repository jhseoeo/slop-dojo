'use client'

import { useTranslations } from 'next-intl'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { authClient } from '@/auth/client'

const DEV = { email: 'dev@prolang.local', password: 'dev-password-123', name: 'Dev' }

export function LoginButtons({ next, devLogin }: { next: string; devLogin: boolean }) {
  const t = useTranslations('login')
  const router = useRouter()
  const [pending, setPending] = useState<'github' | 'dev' | null>(null)
  const [failed, setFailed] = useState(false)

  async function github() {
    setPending('github')
    setFailed(false)
    const { error } = await authClient.signIn.social({ provider: 'github', callbackURL: next, errorCallbackURL: '/login' })
    if (error) {
      setFailed(true)
      setPending(null)
    }
  }

  // 개발용: 고정 계정으로 로그인하고, 없으면 만든다. 서버가 개발·e2e에서만 이메일 로그인을 받는다.
  async function dev() {
    setPending('dev')
    setFailed(false)
    let { error } = await authClient.signIn.email({ email: DEV.email, password: DEV.password })
    if (error) ({ error } = await authClient.signUp.email(DEV))
    if (error) {
      setFailed(true)
      setPending(null)
      return
    }
    router.replace(next)
    router.refresh()
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button type="button" disabled={pending !== null} onClick={github} className="btn btn-primary">
        {pending === 'github' ? t('pending') : t('github')}
      </button>
      {devLogin && (
        <button type="button" disabled={pending !== null} onClick={dev} className="btn">
          {pending === 'dev' ? t('pending') : t('dev')}
        </button>
      )}
      {failed && (
        <p role="alert" className="w-full text-sm text-red-pen">
          {t('error')}
        </p>
      )}
    </div>
  )
}
