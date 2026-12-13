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
        <p className="mb-1 text-sm text-zinc-500">{t('output')}</p>
        <pre
          data-testid="expected-output"
          translate="no"
          className="whitespace-pre rounded-lg bg-zinc-100 px-4 py-3 font-mono text-sm dark:bg-zinc-900"
        >
          {view.expectedOutput}
        </pre>
      </div>
    </section>
  )
}
