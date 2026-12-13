// 콘텐츠 번들은 서버에서만 읽는다. 리뷰 정답 키가 들어 있어 클라이언트 번들에 들어가면 안 된다.
import 'server-only'
import bundle from '@/generated/content-go.json'
import type { BundledProblem, ContentBundle } from './build'
import type { Round, Unit } from './schema'

const content = bundle as unknown as ContentBundle

export function getContent(): ContentBundle {
  return content
}

export function getProblem(id: string): BundledProblem | undefined {
  return Object.hasOwn(content.problems, id) ? content.problems[id] : undefined
}

export function findRound(unitId: string, roundId: string): { unit: Unit; round: Round } | undefined {
  const unit = content.curriculum.units.find((u) => u.id === unitId)
  const round = unit?.rounds.find((r) => r.id === roundId)
  return unit && round ? { unit, round } : undefined
}
