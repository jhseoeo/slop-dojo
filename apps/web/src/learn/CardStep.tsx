import type { ProblemView } from '@/content/views'
import { Markdown } from '@/markdown/Markdown'
import { CardExample } from './CardExample'
import { Workspace } from './Workspace'

export function CardStep({ view }: { view: Extract<ProblemView, { type: 'card' }> }) {
  return (
    <Workspace code={<CardExample view={view} />}>
      <Markdown source={view.prompt} />
    </Workspace>
  )
}
