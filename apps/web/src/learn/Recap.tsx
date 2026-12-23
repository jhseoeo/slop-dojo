'use client'

import { useTranslations } from 'next-intl'
import type { Ref } from 'react'
import { InlineMarkdown } from '@/markdown/Markdown'
import type { StepOutcome } from '@/progress/results'
import type { ComboResult } from './combo'
import type { RoundStep } from './RoundSession'

export type RecapRow = { step: RoundStep; outcome: Partial<StepOutcome> | null; opened: boolean; names: string[] }

// 끝 화면의 문제 목록. 줄을 누르면 그 문제로 돌아간다. 답을 열지 않은 문제는 밑구조 이름이 힌트라서 적지 않는다.
export function Recap({ rows, onOpen, focusRef, focusId }: { rows: RecapRow[]; onOpen: (row: RecapRow) => void; focusRef: Ref<HTMLButtonElement>; focusId: string | null }) {
  const t = useTranslations('round')
  return (
    <ol data-recap className="border-t border-rule">
      {rows.map((row) => {
        const { step, outcome, opened, names } = row
        return (
          <li key={step.id} data-recap-id={step.id} className="border-b border-rule">
            <button ref={step.id === focusId ? focusRef : undefined} type="button" onClick={() => onOpen(row)} className="recap-row">
              <span className="min-w-0 flex-1">
                <span data-recap-label className="block">
                  <InlineMarkdown source={step.label} />
                </span>
                <span data-recap-topic className="flex flex-wrap gap-x-3 text-sm text-graphite">
                  <span>{t(`stepType.${step.type}`)}</span>
                  {opened && names.length > 0 && <span>{names.join(', ')}</span>}
                </span>
              </span>
              <span data-recap-result className="shrink-0">
                {!outcome && opened ? <span className="text-graphite">{t('result.ungraded')}</span> : <StepResult r={outcome?.result} fixed={outcome?.fixed} clean={outcome?.clean} />}
              </span>
              <span data-recap-action className="w-18 shrink-0 text-right text-sm underline underline-offset-4">
                {t(opened ? 'recap.again' : 'recap.solve')}
              </span>
            </button>
          </li>
        )
      })}
    </ol>
  )
}

// clean: 고칠 것 없는 코드에 지적을 남겼으면 "거의" 대신 어떤 문제였는지 적는다.
export function StepResult({ r, fixed, clean }: { r?: ComboResult; fixed?: boolean; clean?: true }) {
  const t = useTranslations('round')
  return (
    <span className={r === 'correct' ? 'text-jade' : r === 'wrong' ? 'text-red-pen' : 'text-graphite'}>
      {t(`result.${clean && r === 'partial' ? 'clean' : (r ?? 'skipped')}`)}
      {fixed && <span className="text-graphite">, {t('fixed')}</span>}
    </span>
  )
}
