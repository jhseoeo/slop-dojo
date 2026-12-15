// 채점 결과로 도감이 바뀐 함정 (처음 잡음, 마스터). 리뷰·조건 쓰기 결과 화면이 보여 준다.
import type { ContentBundle } from '../content/build.ts'
import { pickText } from '../content/text.ts'
import type { Locale } from '../i18n/locale.ts'
import type { SkillEvent } from './rules.ts'

export type LearnedEvent = { pitfallId: string; name: string; event: 'first' | 'mastered' }

export function learnedFrom(events: SkillEvent[], content: ContentBundle, locale: Locale): LearnedEvent[] {
  const names = new Map(content.pitfalls.map((p) => [p.id, pickText(p.name, locale)]))
  return events.flatMap((e) =>
    e.kind === 'pitfall' && (e.event === 'first' || e.event === 'mastered')
      ? [{ pitfallId: e.tagId, name: names.get(e.tagId) ?? e.tagId, event: e.event }]
      : [],
  )
}
