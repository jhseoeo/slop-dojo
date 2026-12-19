import { getTranslations } from 'next-intl/server'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Workspace } from './Workspace'
import { Markdown } from '@/markdown/Markdown'

export async function CardStep({ view }: { view: Extract<ProblemView, { type: 'card' }> }) {
  const t = await getTranslations('card')
  return (
    <Workspace
      wide
      code={view.example.map((f) => (
        <CodeView key={f.name} file={f} />
      ))}
    >
      <Markdown source={view.prompt} />
      <div>
        <p className="mb-1 font-mono text-label-md text-graphite">{t('output')}</p>
        <pre data-testid="expected-output" translate="no" className="output">
          {view.expectedOutput}
        </pre>
      </div>
    </Workspace>
  )
}
