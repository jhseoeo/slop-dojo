// 경로의 [lang]을 확인한다. 모르는 언어나 준비 중인 언어면 404.
import 'server-only'
import { notFound } from 'next/navigation'
import { openLanguage, type LanguageId } from './languages'

export function requireOpenLanguage(param: string): LanguageId {
  const lang = openLanguage(param)
  if (!lang) notFound()
  return lang
}
