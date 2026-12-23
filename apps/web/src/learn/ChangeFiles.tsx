'use client'

import { useTranslations } from 'next-intl'
import { useRef, type ReactNode } from 'react'
import type { CodeFileView } from '@/code/highlight'

// 변경 리뷰의 파일 탭 (DESIGN.md Components 변경 리뷰). 처음에는 아무것도 열지 않는다: 볼 파일을 고르는 것이 첫 일이다.
// 탭에서는 ←→로 옮기고 Enter로 연다. 지나가기만 한 파일은 열리지 않는다. 코드에서 ←→로 옮기는 것은 CodeView의 onSide가 한다.
// 닫힌 파일도 그려 둔 채 숨긴다. 쓰던 지시와 줄 자리가 남는다.
export function ChangeFiles({
  id,
  files,
  open,
  onOpen,
  note,
  empty,
  children,
}: {
  id: string
  files: CodeFileView[]
  open: string | null
  onOpen: (name: string) => void
  note: (name: string) => ReactNode
  empty: string
  children: (file: CodeFileView) => ReactNode
}) {
  const t = useTranslations('review.change')
  const tabs = useRef<(HTMLButtonElement | null)[]>([])

  const size = ({ change, lines }: CodeFileView) => {
    if (change?.status === 'new') return t('new', { n: lines.length })
    if (change?.status !== 'changed') return t('same')
    return [change.added.length > 0 && `+${change.added.length}`, change.removed.length > 0 && `−${change.removed.length}`].filter(Boolean).join(' ')
  }

  return (
    <>
      <div role="tablist" aria-label={t('files')} className="sticky -top-6 z-10 -mt-6 flex flex-wrap gap-2 bg-screen pt-6 pb-2">
        {files.map((f, i) => (
          <button
            key={f.name}
            ref={(el) => {
              tabs.current[i] = el
            }}
            type="button"
            role="tab"
            id={tabId(id, f.name)}
            aria-selected={f.name === open}
            aria-controls={panelId(id, f.name)}
            tabIndex={f.name === (open ?? files[0]!.name) ? 0 : -1}
            onClick={() => onOpen(f.name)}
            onKeyDown={(e) => {
              const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
              if (step === 0) return
              e.preventDefault()
              tabs.current[(i + step + files.length) % files.length]?.focus()
            }}
            className="file-tab"
          >
            <span>{f.name}</span>
            <span className={`text-graphite ${f.change?.status === 'changed' ? '' : 'font-sans tabular-nums'}`}>{size(f)}</span>
            {note(f.name)}
          </button>
        ))}
      </div>
      {open === null && <p className="text-sm text-graphite">{empty}</p>}
      {files.map((f) => (
        <div key={f.name} role="tabpanel" id={panelId(id, f.name)} aria-labelledby={tabId(id, f.name)} tabIndex={-1} hidden={f.name !== open} className="outline-none">
          {children(f)}
        </div>
      ))}
    </>
  )
}

const tabId = (id: string, file: string) => `${id}-tab-${file}`
export const panelId = (id: string, file: string) => `${id}-file-${file}`
