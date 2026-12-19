import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { getUser } from '@/auth/server'
import { LocaleSwitcher } from './LocaleSwitcher'
import { UserMenu } from './UserMenu'
import { Wordmark } from './Wordmark'

export async function Header() {
  const t = await getTranslations('common')
  const user = await getUser()
  return (
    <header className="sticky top-0 z-40 flex h-header items-center justify-between border-b border-rule bg-page px-6">
      <Link href="/" className="rounded-sm">
        <Wordmark label={t('appName')} />
      </Link>
      <div className="flex items-center gap-5 font-mono text-label-md">
        {user && (
          <Link href="/dex" className="text-graphite hover:text-ink">
            {t('dex')}
          </Link>
        )}
        <LocaleSwitcher />
        {user && <UserMenu name={user.name} image={user.image} />}
      </div>
    </header>
  )
}
