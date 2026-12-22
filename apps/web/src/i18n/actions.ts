'use server'

import { cookies } from 'next/headers'
import { isOpenLocale, LOCALE_COOKIE } from './locale'

export async function setLocale(locale: string): Promise<void> {
  if (!isOpenLocale(locale)) return
  ;(await cookies()).set(LOCALE_COOKIE, locale, { maxAge: 60 * 60 * 24 * 365, path: '/', sameSite: 'lax' })
}
