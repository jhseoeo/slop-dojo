'use client'

import type { SourceFile } from '@prolang/runner'
import { useTranslations } from 'next-intl'
import { useEffect, useRef, useState } from 'react'
import { printedSteps } from '@/review/example'
import type { Example } from '@/review/types'
import { PrepareStatus } from '@/runner/PrepareStatus'
import { ShownPanel, type Shown } from './OutcomePanel'
import { useTestRun } from './VisibleTests'

// 못 맞힌 곳마다 받은 코드가 언제 어긋나는지 열어 본다. 누르면 받은 코드를 그 상황에서 돌려 단계마다 나온 것을 보여 준다.
// 나와야 하는 값, 줄, 고치는 방법은 말하지 않는다. 그것을 찾아 쓰는 것이 이 문제다.
// open: 줄은 맞혀서 지시만 고치면 되는 곳. 곳이 둘이면 어느 쪽의 예시인지 버튼에 적는다.
export function MissExamples({ examples: all, open, files }: { examples: Example[]; open: Set<number>; files: SourceFile[] }) {
  const t = useTranslations('review.example')
  const examples = [...all].sort((a, b) => Number(open.has(b.issue)) - Number(open.has(a.issue))) // 위의 제목(지시를 고쳐 쓸 곳, 아직 못 찾은 곳)과 같은 순서
  const tests = useTestRun()
  const [running, setRunning] = useState<number | null>(null)
  const [shown, setShown] = useState<Record<number, Shown>>({})
  const ref = useRef<HTMLDivElement>(null)
  const opened = useRef<number | null>(null)
  const title = useRef<HTMLParagraphElement>(null)
  // 누른 버튼이 사라지므로 초점을 결과로 옮긴다
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    title.current?.parentElement?.scrollIntoView({ block: 'nearest' })
  }, [shown])
  useEffect(() => {
    if (tests.busy) ref.current?.scrollIntoView({ block: 'nearest' })
  }, [tests.busy])

  async function run(e: Example) {
    opened.current = e.issue
    setRunning(e.issue)
    const r = await tests.run(files, [e.file])
    setRunning(null)
    if (r) setShown((s) => ({ ...s, [e.issue]: r }))
  }

  const printed = (e: Example) => {
    const r = shown[e.issue]
    const lines = r && 'outcome' in r && r.outcome.kind === 'tested' ? printedSteps(r.outcome.exec.stdout) : []
    return lines.length === e.steps.length ? lines : null
  }
  const first = examples.find(printed) // 읽는 법은 처음 하나에만 적는다
  const group = (e: Example) => (examples.length === 1 ? 'only' : open.has(e.issue) ? 'open' : 'notFound')
  return (
    <div ref={ref} data-examples aria-live="polite" className="scroll-my-6 space-y-3">
      {examples.map((e) => {
        const same = examples.filter((x) => group(x) === group(e))
        const name = { where: group(e), n: same.length > 1 ? same.indexOf(e) + 1 : 0 }
        const r = shown[e.issue]
        const lines = printed(e)
        if (lines)
          return (
            <div key={e.issue} data-example className="scroll-my-6 space-y-3">
              <p ref={e.issue === opened.current ? title : undefined} tabIndex={-1} className="font-semibold outline-none">
                {t('title', name)}
              </p>
              {e === first && <p className="text-sm text-graphite">{t('compare', { steps: Math.max(...examples.map((x) => x.steps.length)) })}</p>}
              <ol className="space-y-3">
                {e.steps.map((does, i) => (
                  <li key={i} className="space-y-1">
                    <p className="text-sm">{does}</p>
                    <pre translate="no" className="output">
                      {lines[i]}
                    </pre>
                  </li>
                ))}
              </ol>
            </div>
          )
        return (
          <div key={e.issue} className="space-y-2">
            <button type="button" disabled={tests.busy} onClick={() => run(e)} className="btn">
              {t('open', name)}
            </button>
            {running === e.issue && (
              <>
                <PrepareStatus />
                <p className="text-sm text-graphite">{t('running')}</p>
              </>
            )}
            {r && running !== e.issue && <ShownPanel shown={r} />}
          </div>
        )
      })}
    </div>
  )
}
