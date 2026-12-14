import type { Metadata, Viewport } from 'next'
import { NextIntlClientProvider } from 'next-intl'
import { getLocale, getTranslations } from 'next-intl/server'
import type { ReactNode } from 'react'
import { Header } from '@/components/Header'
// 글꼴은 자체 호스팅한다 (빌드 때 네트워크가 필요 없다). 한글은 유니코드 구간별로 나뉘어 쓰는 글자만 받는다.
import '@fontsource/ibm-plex-sans-kr/400.css'
import '@fontsource/ibm-plex-sans-kr/500.css'
import '@fontsource/ibm-plex-sans-kr/600.css'
import '@fontsource/ibm-plex-sans-kr/700.css'
import '@fontsource/ibm-plex-mono/400.css'
import '@fontsource/ibm-plex-mono/600.css'
import './globals.css'

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('common')
  return { title: t('appName') }
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f3f5f7' },
    { media: '(prefers-color-scheme: dark)', color: '#12171d' },
  ],
}

export default async function RootLayout({ children }: { children: ReactNode }) {
  const locale = await getLocale()
  const t = await getTranslations('desktopOnly')
  const tc = await getTranslations('common')
  return (
    <html lang={locale}>
      <body className="min-h-screen bg-page text-ink">
        <NextIntlClientProvider>
          {/* 데스크톱 전용 (설계 4.3): 1024px 미만에서는 안내만 보인다. */}
          <div className="hidden min-h-screen flex-col items-center justify-center gap-3 p-8 text-center max-lg:flex">
            <p className="text-lg font-semibold">{t('title')}</p>
            <p className="text-sm text-graphite">{t('body')}</p>
          </div>
          <div className="max-lg:hidden">
            <a
              href="#main"
              className="sr-only rounded-sm bg-ink px-3 py-2 text-surface focus:not-sr-only focus:absolute focus:top-2 focus:left-2"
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
