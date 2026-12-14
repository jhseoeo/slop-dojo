import { getTranslations } from 'next-intl/server'
import { CodeView } from '@/code/CodeView'
import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'

export async function CardStep({ view }: { view: Extract<ProblemView, { type: 'card' }> }) {
  const t = await getTranslations('card')
  return (
    <section className="space-y-6">
      <Markdown source={view.prompt} />
      {view.example.map((f) => (
        <CodeView key={f.name} file={f} />
      ))}
      <div>
        <p className="mb-1 text-sm text-graphite">{t('output')}</p>
        <pre
          data-testid="expected-output"
          translate="no"
          className="output"
        >
          {view.expectedOutput}
        </pre>
      </div>
    </section>
  )
}
