'use client'

import type { ReactNode, Ref } from 'react'
import type { CodeFileView } from './highlight'

// 줄 상태의 색은 globals.css의 .code-line[data-state] 규칙이 준다 (DESIGN.md Components).
export type LineState = 'none' | 'selected' | 'correct' | 'partial' | 'wrong' | 'neutral' | 'answer'

// 줄 번호가 붙은 코드. onLineClick이 있으면 줄마다 버튼이라 눌러서(키보드로도) 표시할 수 있다 (리뷰 문제).
// lineNote는 줄 끝에 붙는 짧은 글자다 (잡았다 도장, 놓친 곳). 상태를 색만으로 알리지 않으려고 쓴다.
// 코드는 자동 번역에서 뺀다 (translate="no").
export function CodeView({
  file,
  lineState,
  lineNote,
  onLineClick,
  ref,
}: {
  file: CodeFileView
  lineState?: (line: number) => LineState
  lineNote?: (line: number) => ReactNode
  onLineClick?: (line: number) => void
  ref?: Ref<HTMLElement>
}) {
  return (
    <figure
      ref={ref}
      data-testid="code-view"
      translate="no"
      className="min-w-0 overflow-hidden rounded-lg border border-rule bg-surface"
    >
      <figcaption className="border-b border-rule px-3 py-1 font-mono text-code-sm text-graphite">{file.name}</figcaption>
      <div className="overflow-x-auto py-2 font-mono text-[14px] leading-[1.75]">
        {file.lines.map((line, i) => {
          const n = i + 1
          const state = lineState?.(n) ?? 'none'
          const note = lineNote?.(n)
          const content = (
            <>
              <span className="w-10 shrink-0 select-none pr-3 text-right text-graphite">{n}</span>
              <code className="whitespace-pre pr-4">
                {line.tokens.length === 0
                  ? ' '
                  : line.tokens.map((t, j) => (
                      <span key={j} className="shiki-token" style={t.style}>
                        {t.content}
                      </span>
                    ))}
              </code>
              {note && (
                <span data-note className="line-note">
                  {note}
                </span>
              )}
            </>
          )
          return onLineClick ? (
            <button
              key={n}
              type="button"
              data-line={n}
              data-state={state}
              aria-pressed={state !== 'none'}
              onClick={() => onLineClick(n)}
              className="code-line flex w-full min-w-max cursor-pointer items-center text-left focus-visible:outline-offset-[-2px]"
            >
              {content}
            </button>
          ) : (
            <div key={n} data-line={n} data-state={state} className="code-line flex min-w-max items-center">
              {content}
            </div>
          )
        })}
      </div>
    </figure>
  )
}
