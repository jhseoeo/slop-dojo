import { useTranslations } from 'next-intl'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'

// 설명 카드의 코드와 실행 결과. 레슨의 카드 단계와, 틀린 뒤 다시 펼친 카드가 같이 쓴다.
export function CardExample({ view }: { view: Extract<ProblemView, { type: 'card' }> }) {
  const t = useTranslations('card')
  return (
    <>
      {view.example.map((f) => (
        <CodeView key={f.name} file={f} />
      ))}
      {/* 실행 결과는 코드 바로 밑, 코드 패널과 같은 모양의 창이다 (위에 따로 라벨을 달지 않는다) */}
      <figure className="overflow-hidden rounded-lg border border-rule bg-surface">
        <figcaption className="border-b border-rule px-3 py-1 text-code-sm text-graphite">{t('output')}</figcaption>
        <pre data-testid="expected-output" translate="no" className="max-h-80 overflow-auto whitespace-pre px-4 py-3 font-mono text-code-sm">
          {view.expectedOutput}
        </pre>
      </figure>
    </>
  )
}
