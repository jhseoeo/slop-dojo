'use client'

import type { CodeFileView } from './highlight'

export type LineState = 'none' | 'selected' | 'correct' | 'wrong' | 'neutral' | 'answer'

const LINE_BG: Record<LineState, string> = {
  none: '',
  selected: 'bg-amber-100 dark:bg-amber-900/40',
  correct: 'bg-emerald-100 dark:bg-emerald-900/50',
  wrong: 'bg-rose-100 dark:bg-rose-900/50',
  neutral: 'bg-zinc-200 dark:bg-zinc-700/60',
  answer: 'bg-sky-100 dark:bg-sky-900/50',
}

// 줄 번호가 붙은 코드. onLineClick이 있으면 줄마다 눌러서 표시할 수 있다 (리뷰 문제).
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
    <figure data-testid="code-view" className="overflow-hidden rounded-lg border border-zinc-200 dark:border-zinc-800">
      <figcaption className="border-b border-zinc-200 bg-zinc-50 px-3 py-1 font-mono text-xs text-zinc-500 dark:border-zinc-800 dark:bg-zinc-900">
        {file.name}
      </figcaption>
      <pre className="overflow-x-auto py-2 font-mono text-sm leading-6">
        {file.lines.map((line, i) => {
          const n = i + 1
          const state = lineState?.(n) ?? 'none'
          const clickable = onLineClick !== undefined
          return (
            <div
              key={n}
              data-line={n}
              data-state={state}
              {...(clickable
                ? {
                    role: 'button',
                    tabIndex: 0,
                    'aria-pressed': state !== 'none',
                    onClick: () => onLineClick(n),
                    onKeyDown: (e: React.KeyboardEvent) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        onLineClick(n)
                      }
                    },
                  }
                : {})}
              className={`flex ${LINE_BG[state]} ${clickable ? 'cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/30' : ''}`}
            >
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
            </div>
          )
        })}
      </pre>
    </figure>
  )
}
