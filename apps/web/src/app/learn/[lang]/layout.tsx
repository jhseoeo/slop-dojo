import type { ReactNode } from 'react'
import { requireOpenLanguage } from '@/language-param'
import { ComboProvider } from '@/learn/combo'
import { LanguageProvider } from '@/learn/LanguageProvider'
import { RunnerProvider } from '@/runner/RunnerProvider'

// 한 언어의 학습 화면 전체. 모르는 언어·준비 중인 언어는 여기서 404.
// 회차를 옮겨 다녀도 실행기(받아 둔 툴체인)와 콤보가 살아 있게 감싼다.
export default async function LearnLanguageLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  const language = requireOpenLanguage((await params).lang)
  return (
    <LanguageProvider language={language}>
      <RunnerProvider language={language}>
        <ComboProvider>{children}</ComboProvider>
      </RunnerProvider>
    </LanguageProvider>
  )
}
