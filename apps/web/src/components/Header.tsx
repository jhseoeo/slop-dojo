import { getTranslations } from 'next-intl/server'
import Link from 'next/link'
import { LocaleSwitcher } from './LocaleSwitcher'

export async function Header() {
  const t = await getTranslations('common')
  return (
    <header className="flex items-center justify-between border-b border-zinc-200 px-6 py-3 dark:border-zinc-800">
      <Link href="/" className="font-semibold hover:text-zinc-600 dark:hover:text-zinc-300">
        {t('appName')}
      </Link>
      <LocaleSwitcher />
    </header>
  )
}
