// 틀린 문제의 답 밑에서 다시 펼쳐 보는 설명 카드. 그 밑구조(출력 예측은 개념)를 가르친 레슨의 카드 전부다.
import type { ContentBundle } from '../content/build.ts'
import { toProblemView, type ProblemView } from '../content/views.ts'
import type { Locale } from '../i18n/locale.ts'
import { roundLabel } from './roundLabel.ts'

type CardView = Extract<ProblemView, { type: 'card' }>
// id는 그 레슨의 첫 카드, pages는 이어지는 카드까지 순서대로.
export type LessonCard = { id: string; title: string; pages: CardView[] }

// 앞에 적은 개념부터 찾는다. 가르치는 레슨이 없으면 undefined.
export async function conceptCard(content: ContentBundle, concepts: string[], locale: Locale): Promise<LessonCard | undefined> {
  const rounds = content.curriculum.units.flatMap((u) => u.rounds)
  const round = concepts.flatMap((c) => rounds.find((r) => r.concepts.includes(c)) ?? [])[0]
  if (!round) return undefined
  const views = await Promise.all([round.card, ...(round.moreCards ?? [])].flatMap((id) => content.problems[id] ?? []).map((p) => toProblemView(p, locale)))
  const pages = views.filter((v): v is CardView => v.type === 'card')
  return pages.length > 0 ? { id: round.card, title: roundLabel(round, content.concepts, locale), pages } : undefined
}

// 관례(slices 패키지 등)는 따로 가르치는 카드가 없다. 개념이 같다고 slice 카드를 보여 주면 놓친 것과 상관없는 설명이 나온다.
export async function pitfallCard(content: ContentBundle, pitfallId: string, locale: Locale): Promise<LessonCard | undefined> {
  const pitfall = content.pitfalls.find((p) => p.id === pitfallId)
  return pitfall?.kind === 'structure' ? conceptCard(content, pitfall.concepts, locale) : undefined
}
