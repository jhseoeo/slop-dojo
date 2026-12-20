'use client'

import { useState, type ReactNode } from 'react'
import { CodeView } from '@/code/CodeView'
import type { CodeFileView } from '@/code/highlight'

type Text = {
  request: string
  requestText: string
  passed: string
  ask: string
  notThis: string
  reveal: string
  caught: string
  structureName: string
  instruction: string
}

// 첫 화면의 리뷰 문제 하나. 방문자가 줄을 눌러 본다: 맞는 줄이면 형광펜과 잡았다 도장, 그리고 밑구조와 AI에게 보낼 지시가 열린다.
// 다른 줄은 그 자리에 "아니에요"만 남긴다. 답 보기로 바로 열 수도 있다.
export function HeroSample({
  caption,
  file,
  answer,
  text,
  structureText,
  instructionText,
}: {
  caption: string
  file: CodeFileView
  answer: number
  text: Text
  structureText: ReactNode
  instructionText: ReactNode
}) {
  const [tried, setTried] = useState<number | null>(null)
  const [solved, setSolved] = useState(false)

  function pick(n: number) {
    if (solved) return
    if (n === answer) setSolved(true)
    else setTried(n)
  }

  return (
    <figure aria-label={caption} data-hero-sample className="grid grid-cols-[minmax(0,7fr)_minmax(320px,5fr)] items-start gap-10">
      <CodeView
        file={file}
        onLineClick={pick}
        lineState={(n) => (solved && n === answer ? 'selected' : !solved && n === tried ? 'wrong' : 'none')}
        lineNote={(n) =>
          solved && n === answer ? (
            <span className="stamp hero-stamp text-ink">{text.caught}</span>
          ) : !solved && n === tried ? (
            <span className="text-red-pen">{text.notThis}</span>
          ) : null
        }
      />
      <div className="space-y-6">
        <div className="space-y-2">
          <p className="text-sm text-graphite">{text.request}</p>
          <blockquote className="text-lg leading-relaxed">“{text.requestText}”</blockquote>
        </div>
        {solved ? (
          <div role="status" className="space-y-6">
            <div className="space-y-2">
              <h2 className="text-headline-md">{text.structureName}</h2>
              <p className="leading-relaxed">{structureText}</p>
            </div>
            <div className="space-y-2">
              <p>{text.instruction}</p>
              <p className="rounded-md bg-screen px-4 py-3 leading-relaxed">{instructionText}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <p translate="no" className="whitespace-pre font-mono text-code-sm text-graphite">
              ok{'  '}example/orders{'  '}0.004s
            </p>
            <p>
              {text.passed} {text.ask}
            </p>
            <button type="button" onClick={() => setSolved(true)} className="text-sm text-graphite underline underline-offset-4 hover:text-ink">
              {text.reveal}
            </button>
          </div>
        )}
      </div>
    </figure>
  )
}
