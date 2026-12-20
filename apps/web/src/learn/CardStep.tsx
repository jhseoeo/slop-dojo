import { getTranslations } from 'next-intl/server'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Workspace } from './Workspace'
import { Markdown } from '@/markdown/Markdown'

export async function CardStep({ view }: { view: Extract<ProblemView, { type: 'card' }> }) {
  const t = await getTranslations('card')
  return (
    <Workspace
      code={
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
      }
    >
      <Markdown source={view.prompt} />
    </Workspace>
  )
}
