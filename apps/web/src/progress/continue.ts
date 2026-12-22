// "이어서 하기" 목적지. 마지막으로 연 회차를 안 끝냈으면 그 단계, 끝냈으면 그 뒤로 아직 안 끝낸 회차(없으면 앞에서 건너뛴 회차).
// 아직 아무것도 안 열었거나 레슨을 다 끝냈으면 null.
import type { Curriculum } from '../content/schema.ts'
import type { LanguageId } from '../languages.ts'
import { roundPath } from '../paths.ts'
import type { HomeProgress } from './repo.ts'

export function continueTarget(
  language: LanguageId,
  c: Curriculum,
  { last, completed }: HomeProgress,
): { href: string; unitId: string; roundId: string } | null {
  if (!last) return null
  const rounds = c.units.flatMap((u) => u.rounds.map((r) => ({ unitId: u.id, roundId: r.id })))
  const at = rounds.findIndex((r) => r.unitId === last.unitId && r.roundId === last.roundId)
  if (at >= 0 && !last.completed) return { href: roundPath(language, last.unitId, last.roundId, last.step), ...rounds[at]! }
  const next = [...rounds.slice(at + 1), ...rounds.slice(0, at + 1)].find((r) => !completed.includes(`${r.unitId}/${r.roundId}`))
  return next ? { href: roundPath(language, next.unitId, next.roundId), ...next } : null
}
