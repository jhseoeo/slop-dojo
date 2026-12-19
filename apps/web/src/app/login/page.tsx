import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { readAuthEnv } from '@/auth/config'
import { safeNext } from '@/auth/next'
import { getUser } from '@/auth/server'
import { Hero } from '@/components/Hero'
import { PageFrame } from '@/components/PageFrame'
import { LoginButtons } from './LoginButtons'

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string | string[]; error?: string | string[] }> }) {
  const sp = await searchParams
  const next = safeNext(typeof sp.next === 'string' ? sp.next : undefined)
  if (await getUser()) redirect(next)
  const t = await getTranslations('login')
  return (
    <PageFrame>
      <div className="grid grid-cols-[minmax(0,7fr)_minmax(340px,5fr)] items-start gap-16">
        <Hero />
        <aside className="space-y-6 pt-2">
          <header className="space-y-2">
            <h2 className="text-headline-lg">{t('title')}</h2>
            <p className="text-graphite">{t('intro')}</p>
          </header>
          {sp.error && (
            <p role="alert" className="text-sm text-red-pen">
              {t('error')}
            </p>
          )}
          <LoginButtons next={next} devLogin={readAuthEnv().devLogin} />
        </aside>
      </div>
    </PageFrame>
  )
}
