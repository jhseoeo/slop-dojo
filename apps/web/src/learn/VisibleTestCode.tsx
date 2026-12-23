'use client'

import { useTranslations } from 'next-intl'
import { useId, useRef, type ReactNode } from 'react'
import { CodeView } from '@/code/CodeView'
import type { CodeFileView } from '@/code/highlight'

// 지문의 "보이는 테스트"와 그 테스트 코드 (리뷰). 지문의 낱말을 누르면 접어 둔 코드를 펼치고 그리로 간다.
// 테스트 코드에는 표시할 줄이 없다. 어긋난 곳은 늘 AI가 짠 코드에 있다.
export function useVisibleTestCode(files: CodeFileView[]) {
  const t = useTranslations('review')
  const id = useId()
  const ref = useRef<HTMLDetailsElement>(null)

  function show() {
    const box = ref.current
    if (!box) return
    box.open = true
    box.querySelector('summary')!.focus({ preventScroll: true })
    box.scrollIntoView({ block: 'nearest' })
  }

  return {
    // 지문에 그 낱말이 있으면 누를 수 있게 나눠 그린다. 없으면(확인용 문제) null이다.
    inIntro(intro: string): ReactNode {
      const word = t('visibleTests')
      const at = intro.indexOf(word)
      if (at < 0 || files.length === 0) return null
      const rest = intro.slice(at + word.length)
      const particle = /^\S*/.exec(rest)![0] // 버튼과 조사 사이에서 줄이 바뀌지 않게 묶는다
      return (
        <p>
          {intro.slice(0, at)}
          <span className="whitespace-nowrap">
            <button type="button" aria-controls={id} onClick={show} className="cursor-pointer underline underline-offset-4 hover:text-graphite">
              {word}
            </button>
            {particle}
          </span>
          {rest.slice(particle.length)}
        </p>
      )
    },
    code: files.length > 0 && (
      <details ref={ref} id={id} data-test-code className="scroll-my-6">
        <summary className="w-fit cursor-pointer rounded-sm text-sm">{t('testCode')}</summary>
        <div className="space-y-3 pt-3">
          {files.map((f) => (
            <CodeView key={f.name} file={f} />
          ))}
        </div>
      </details>
    ),
  }
}
