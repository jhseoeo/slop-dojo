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
      <Hero
        actions={
          <div className="space-y-3">
            {sp.error && (
              <p role="alert" className="text-sm text-red-pen">
                {t('error')}
              </p>
            )}
            <LoginButtons next={next} devLogin={readAuthEnv().devLogin} />
            <p className="text-sm text-graphite">{t('intro')}</p>
          </div>
        }
      />
    </PageFrame>
  )
}
