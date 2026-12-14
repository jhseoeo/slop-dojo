import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { getUser } from '@/auth/server'
import { LocaleSwitcher } from './LocaleSwitcher'
import { UserMenu } from './UserMenu'

export async function Header() {
  const t = await getTranslations('common')
  const user = await getUser()
  return (
    <header className="flex items-center justify-between border-b border-rule bg-surface px-6 py-3">
      <Link href="/" className="font-semibold hover:text-graphite">
        {t('appName')}
      </Link>
      <div className="flex items-center gap-4">
        {user && (
          <Link href="/dex" className="text-sm hover:text-graphite">
            {t('dex')}
          </Link>
        )}
        <LocaleSwitcher />
        {user && <UserMenu name={user.name} image={user.image} />}
      </div>
    </header>
  )
}
