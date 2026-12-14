import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { readAuthEnv } from '@/auth/config'
import { safeNext } from '@/auth/next'
import { getUser } from '@/auth/server'
import { LoginButtons } from './LoginButtons'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const sp = await searchParams
  const next = safeNext(typeof sp.next === 'string' ? sp.next : undefined)
  if (await getUser()) redirect(next)
  const t = await getTranslations('login')
  return (
    <div className="mx-auto max-w-md space-y-6 py-16">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-balance">{t('title')}</h1>
        <p className="text-zinc-500">{t('intro')}</p>
      </header>
      {sp.error && (
        <p role="alert" className="text-sm text-rose-600">
          {t('error')}
        </p>
      )}
      <LoginButtons next={next} devLogin={readAuthEnv().devLogin} />
    </div>
  )
}
