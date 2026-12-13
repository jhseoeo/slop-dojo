import type { Metadata, Viewport } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { Header } from '@/components/Header'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common')
  return { title: t('appName') }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#09090b' },
  ],
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  const t = await getTranslations('desktopOnly')
  const tc = await getTranslations('common')
  return (
    <html lang={locale}>
      <body className="min-h-screen bg-white text-zinc-900 dark:bg-zinc-950 dark:text-zinc-100">
        <NextIntlClientProvider>
          {/* 데스크톱 전용 (설계 4.3): 1024px 미만에서는 안내만 보인다. */}
          <div className="hidden min-h-screen flex-col items-center justify-center gap-3 p-8 text-center max-lg:flex">
            <p className="text-lg font-semibold">{t('title')}</p>
            <p className="text-sm text-zinc-500">{t('body')}</p>
          </div>
          <div className="max-lg:hidden">
            <a
              href="#main"
              className="sr-only rounded bg-zinc-900 px-3 py-2 text-white focus:not-sr-only focus:absolute focus:top-2 focus:left-2 dark:bg-zinc-100 dark:text-zinc-900"
            >
              {tc('skipToMain')}
            </a>
            <Header />
            <main id="main" className="mx-auto max-w-6xl px-6 py-8">
              {children}
            </main>
          </div>
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
