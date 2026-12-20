'use client'

import { Fragment, type ReactNode, type Ref } from 'react'
import type { CodeFileView } from './highlight'

// 줄 상태의 색은 globals.css의 .code-line[data-state] 규칙이 준다 (DESIGN.md Components).
export type LineState = 'none' | 'selected' | 'correct' | 'partial' | 'wrong' | 'neutral' | 'answer'

// 줄 번호가 붙은 코드. onLineClick이 있으면 줄마다 버튼이라 눌러서(키보드로도) 표시할 수 있다 (리뷰 문제).
// lineNote는 줄 끝에 붙는 짧은 글자다 (잡았다 도장, 놓친 곳). 상태를 색만으로 알리지 않으려고 쓴다.
// after는 줄 바로 밑에 끼워 넣는 칸이다 (리뷰의 지시 입력칸, GitHub 리뷰 코멘트처럼).
// wrap이면 긴 줄을 가로 스크롤 대신 접어서, 끼워 넣은 칸이 코드 폭에 맞는다.
// 코드는 자동 번역에서 뺀다 (translate="no").
export function CodeView({
  file,
  lineState,
  lineNote,
  onLineClick,
  after,
  wrap = false,
  ref,
}: {
  file: CodeFileView
  lineState?: (line: number) => LineState
  lineNote?: (line: number) => ReactNode
  onLineClick?: (line: number) => void
  after?: (line: number) => ReactNode
  wrap?: boolean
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
      <div className={`py-2 font-mono text-[14px] leading-[1.75] ${wrap ? '' : 'overflow-x-auto'}`}>
        {file.lines.map((line, i) => {
          const n = i + 1
          const state = lineState?.(n) ?? 'none'
          const note = lineNote?.(n)
          const content = (
            <>
              <span className="w-10 shrink-0 select-none pr-3 text-right text-graphite">{n}</span>
              <code className={`pr-4 ${wrap ? 'min-w-0 flex-1 whitespace-pre-wrap break-all' : 'whitespace-pre'}`}>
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
          const extra = after?.(n)
          const row = onLineClick ? (
            <button
              type="button"
              data-line={n}
              data-state={state}
              aria-pressed={state !== 'none'}
              onClick={() => onLineClick(n)}
              className={`code-line flex w-full cursor-pointer items-center text-left ${wrap ? '' : 'min-w-max'}`}
            >
              {content}
            </button>
          ) : (
            <div data-line={n} data-state={state} className={`code-line flex items-center ${wrap ? '' : 'min-w-max'}`}>
              {content}
            </div>
          )
          return (
            <Fragment key={n}>
              {row}
              {extra && (
                <div data-rail-item={n} className="my-1 mr-3 ml-10 space-y-2 rounded-md border border-rule bg-surface p-3 font-sans text-[15px] leading-normal">
                  {extra}
                </div>
              )}
            </Fragment>
          )
        })}
      </div>
    </figure>
  )
}
