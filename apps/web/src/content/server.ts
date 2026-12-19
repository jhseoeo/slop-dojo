// 콘텐츠 번들은 서버에서만 읽는다. 리뷰 정답 키가 들어 있어 클라이언트 번들에 들어가면 안 된다.
// 언어마다 번들 하나 (scripts/build-content.ts가 만든 src/generated/content-<언어>.json).
import 'server-only'
import { bundles } from '@/generated/content-index'
import type { LanguageId } from '@/languages'
import type { BundledProblem, ContentBundle } from './build'
import type { Round, Unit } from './schema'

const all = bundles as unknown as Partial<Record<LanguageId, ContentBundle>>

export function hasContent(lang: LanguageId): boolean {
  return Object.hasOwn(all, lang)
}

// 열린 언어는 빌드가 번들을 꼭 만든다. 없으면 빌드가 잘못된 것이라 던진다.
export function getContent(lang: LanguageId): ContentBundle {
  const c = Object.hasOwn(all, lang) ? all[lang] : undefined
  if (!c) throw new Error(`no content bundle for ${lang}`)
  return c
}

export function getProblem(lang: LanguageId, id: string): BundledProblem | undefined {
  const content = getContent(lang)
  return Object.hasOwn(content.problems, id) ? content.problems[id] : undefined
}

export function findRound(lang: LanguageId, unitId: string, roundId: string): { unit: Unit; round: Round } | undefined {
  const unit = getContent(lang).curriculum.units.find((u) => u.id === unitId)
  const round = unit?.rounds.find((r) => r.id === roundId)
  return unit && round ? { unit, round } : undefined
}
