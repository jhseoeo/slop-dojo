import { getTranslations } from 'next-intl/server'
import { redirect } from 'next/navigation'
import { readAuthEnv } from '@/auth/config'
import { safeNext } from '@/auth/next'
import { getUser } from '@/auth/server'
import { Hero } from '@/components/Hero'
import { PageFrame } from '@/components/PageFrame'
import { getContent } from '@/content/server'
import { LANGUAGES } from '@/languages'
import { LoginButtons } from './LoginButtons'

// 열린 언어마다 지금 있는 레슨 수
const lessonCounts = () =>
  LANGUAGES.filter((l) => l.status === 'open').map((l) => [l.name, getContent(l.id).curriculum.units.reduce((n, u) => n + u.rounds.length, 0)] as const)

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
            <p data-lessons className="text-sm text-graphite">
              {t('lessons', { list: lessonCounts().map(([language, n]) => t('lessonCount', { language, n })).join(', ') })}
            </p>
          </div>
        }
      />
    </PageFrame>
  )
}
