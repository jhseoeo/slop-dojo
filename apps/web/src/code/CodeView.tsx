'use client'

import type { CodeFileView } from './highlight'

export type LineState = 'none' | 'selected' | 'correct' | 'partial' | 'wrong' | 'neutral' | 'answer'

const LINE_BG: Record<LineState, string> = {
  none: '',
  selected: 'bg-amber-100 dark:bg-amber-900/40',
  correct: 'bg-emerald-100 dark:bg-emerald-900/50',
  partial: 'bg-orange-100 dark:bg-orange-900/50',
  wrong: 'bg-rose-100 dark:bg-rose-900/50',
  neutral: 'bg-zinc-200 dark:bg-zinc-700/60',
  answer: 'bg-sky-100 dark:bg-sky-900/50',
}

// 줄 번호가 붙은 코드. onLineClick이 있으면 줄마다 버튼이라 눌러서(키보드로도) 표시할 수 있다 (리뷰 문제).
// 코드는 자동 번역에서 뺀다 (translate="no").
export function CodeView({
  file,
  lineState,
  onLineClick,
}: {
  file: CodeFileView
  lineState?: (line: number) => LineState
  onLineClick?: (line: number) => void
}) {
  return (
    <figure
      data-testid="code-view"
      translate="no"
      className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800"
    >
      <figcaption className="border-b border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
        {file.name}
      </figcaption>
      <div className="overflow-x-auto py-2 font-mono text-sm leading-6">
        {file.lines.map((line, i) => {
          const n = i + 1
          const state = lineState?.(n) ?? 'none'
          const content = (
            <>
              <span className="w-10 shrink-0 select-none pr-3 text-right text-zinc-400">{n}</span>
              <code className="whitespace-pre pr-4">
                {line.tokens.length === 0
                  ? ' '
                  : line.tokens.map((t, j) => (
                      <span key={j} className="shiki-token" style={t.style}>
                        {t.content}
                      </span>
                    ))}
              </code>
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
              className={`flex w-full min-w-max text-left ${LINE_BG[state]} ${state === 'correct' ? 'line-catch' : ''} cursor-pointer hover:bg-amber-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-amber-500 dark:hover:bg-amber-950/30`}
            >
              {content}
            </button>
          ) : (
            <div key={n} data-line={n} data-state={state} className={`flex min-w-max ${LINE_BG[state]} ${state === 'correct' ? 'line-catch' : ''}`}>
              {content}
            </div>
          )
        })}
      </div>
    </figure>
  )
}
