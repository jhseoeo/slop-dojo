import { getRequestConfig } from 'next-intl/server'
import { cookies, headers } from 'next/headers'
import { LOCALE_COOKIE, resolveLocale } from './locale'

// i18n 라우팅 없이 쿠키·Accept-Language로 화면 언어를 정한다 (설계 7.5).
export default getRequestConfig(async () => {
  const locale = resolveLocale((await cookies()).get(LOCALE_COOKIE)?.value, (await headers()).get('accept-language'))
  return { locale, messages: (await import(`../../messages/${locale}.json`)).default }
})
