'use client'

import { Fragment, useState, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import type { CodeFileView, HighlightedLine } from './highlight'

const TAB = 4 // 탭 폭. 써 보기 편집기와 같다

// 줄 상태의 색은 globals.css의 .code-line[data-state] 규칙이 준다 (DESIGN.md Components).
export type LineState = 'none' | 'selected' | 'correct' | 'partial' | 'wrong' | 'neutral' | 'answer'

// 줄 번호가 붙은 코드. onLineClick이 있으면 줄마다 버튼이라 눌러서(키보드로도) 표시할 수 있다 (리뷰 문제).
// lineNote는 줄 끝에 붙는 짧은 글자다 (잡았다 도장, 놓친 곳). 상태를 색만으로 알리지 않으려고 쓴다.
// after는 줄 바로 밑에 끼워 넣는 칸이다 (리뷰의 지시 입력칸, GitHub 리뷰 코멘트처럼).
// wrap이면 긴 줄을 가로 스크롤 대신 낱말 사이에서 접어서, 끼워 넣은 칸이 코드 폭에 맞는다. 접힌 아래쪽은 그 줄의 들여쓰기보다 여섯 칸 더 들어간다:
// 4칸 들여쓰기에는 없는 깊이라 Python에서도 새 블록으로 읽히지 않는다. 탭을 쓰는 Go는 여덟 칸이다(탭 폭의 배수가 아니면 탭 자리가 밀린다).
// onSide가 있으면(변경 리뷰) 줄이 Tab 한 번에 하나로 묶인다: ↑↓로 줄을 옮기고 ←→로 onSide를 부른다. 파일이 여럿이라 줄마다 Tab을 누를 수 없다.
// file.change가 있으면 새 줄에 +와 세로줄을, 없어진 줄에 −를 붙인다. 없어진 줄은 번호가 없고 누를 수 없다. 이름은 탭에 있어 적지 않는다.
// 코드는 자동 번역에서 뺀다 (translate="no").
export function CodeView({
  file,
  lineState,
  lineNote,
  onLineClick,
  onSide,
  after,
  wrap = false,
  ref,
}: {
  file: CodeFileView
  lineState?: (line: number) => LineState
  lineNote?: (line: number) => ReactNode
  onLineClick?: (line: number) => void
  onSide?: (step: 1 | -1) => void
  after?: (line: number) => ReactNode
  wrap?: boolean
  ref?: Ref<HTMLElement>
}) {
  const { change } = file
  const [current, setCurrent] = useState(1) // onSide가 있을 때 Tab으로 들어가는 줄
  const codeClass = `pr-4 ${wrap ? 'min-w-0 flex-1 whitespace-pre-wrap wrap-anywhere' : 'whitespace-pre'}`
  const hangBy = file.name.endsWith('.go') ? 2 * TAB : 6
  const hang = (line: HighlightedLine) => {
    if (!wrap) return undefined
    const indent = /^\s*/.exec(line.tokens.map((t) => t.content).join(''))![0].replaceAll('\t', ' '.repeat(TAB)).length
    return { paddingLeft: `${indent + hangBy}ch`, textIndent: `${-indent - hangBy}ch` }
  }

  function moveLine(e: KeyboardEvent<HTMLButtonElement>, n: number) {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') onSide!(e.key === 'ArrowRight' ? 1 : -1)
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') e.currentTarget.closest('figure')!.querySelector<HTMLElement>(`[data-line="${n + (e.key === 'ArrowDown' ? 1 : -1)}"]`)?.focus()
    else return
    e.preventDefault()
  }

  const removed = (at: number) =>
    change?.removed
      .filter((r) => r.at === at)
      .map((r, i) => (
        <div key={`removed-${i}`} data-removed className={`flex items-start text-graphite ${wrap ? '' : 'min-w-max'}`}>
          <span className="w-10 shrink-0" />
          <Sign char="−" />
          <code className={codeClass} style={hang(r.line)}>{r.line.tokens.map((t) => t.content).join('') || ' '}</code>
        </div>
      ))

  return (
    <figure
      ref={ref}
      data-testid="code-view"
      translate="no"
      className="min-w-0 overflow-hidden rounded-lg border border-rule bg-surface"
    >
      {!change && <figcaption className="border-b border-rule px-3 py-1 font-mono text-code-sm text-graphite">{file.name}</figcaption>}
      <div style={{ tabSize: TAB }} className={`py-2 font-mono text-[14px] leading-[1.75] ${wrap ? '' : 'overflow-x-auto'}`}>
        {file.lines.map((line, i) => {
          const n = i + 1
          const state = lineState?.(n) ?? 'none'
          const note = lineNote?.(n)
          const content = (
            <>
              <span className="w-10 shrink-0 select-none pr-3 text-right text-graphite">{n}</span>
              {change && <Sign char={change.added.includes(n) ? '+' : ''} />}
              <code className={codeClass} style={hang(line)}>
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
              {...(onSide && { tabIndex: n === current ? 0 : -1, onFocus: () => setCurrent(n), onKeyDown: (e: KeyboardEvent<HTMLButtonElement>) => moveLine(e, n) })}
              className={`code-line flex w-full cursor-pointer items-start text-left ${wrap ? '' : 'min-w-max'} ${onSide ? 'scroll-mt-28' : ''}`}
            >
              {content}
            </button>
          ) : (
            <div data-line={n} data-state={state} className={`code-line flex items-start ${wrap ? '' : 'min-w-max'}`}>
              {content}
            </div>
          )
          return (
            <Fragment key={n}>
              {removed(n)}
              {row}
              {extra && (
                <div data-rail-item={n} className="space-y-2 border-y border-rule bg-surface py-3 pr-4 pl-10 font-sans text-[15px] leading-normal">
                  {extra}
                </div>
              )}
            </Fragment>
          )
        })}
        {removed(file.lines.length + 1)}
      </div>
    </figure>
  )
}

// 줄 번호와 코드 사이의 + 또는 −. 새 줄은 세로줄로 이어져서 어디가 바뀌었는지 훑을 수 있다.
function Sign({ char }: { char: '+' | '−' | '' }) {
  return <span className={`w-5 shrink-0 self-stretch border-l-2 pl-1 select-none ${char === '+' ? 'border-graphite text-ink' : 'border-transparent'}`}>{char}</span>
}
