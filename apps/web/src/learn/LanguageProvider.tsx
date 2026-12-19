'use client'

import { createContext, useContext, type ReactNode } from 'react'
import type { LanguageId } from '@/languages'

// 학습 화면(/learn/[lang]/...)의 언어. 단계 컴포넌트가 서버 액션과 링크에 쓴다.
const LanguageContext = createContext<LanguageId | null>(null)

export function LanguageProvider({ language, children }: { language: LanguageId; children: ReactNode }) {
  return <LanguageContext.Provider value={language}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageId {
  const lang = useContext(LanguageContext)
  if (!lang) throw new Error('useLanguage must be used inside <LanguageProvider>')
  return lang
}
