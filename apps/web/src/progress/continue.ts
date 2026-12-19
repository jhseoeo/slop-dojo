// "이어서 하기" 목적지. 끝내지 않은 회차면 그 단계, 끝냈으면 다음 회차.
import { nextRound } from '../content/nav.ts'
import type { Curriculum } from '../content/schema.ts'
import type { LanguageId } from '../languages.ts'
import { roundPath } from '../paths.ts'
import type { LastPosition } from './repo.ts'

export function continueTarget(
  language: LanguageId,
  c: Curriculum,
  last: LastPosition | null,
): { href: string; unitId: string; roundId: string } | null {
  if (!last) return null
  const exists = c.units.some((u) => u.id === last.unitId && u.rounds.some((r) => r.id === last.roundId))
  if (!exists) return null
  if (!last.completed) {
    return { href: roundPath(language, last.unitId, last.roundId, last.step), unitId: last.unitId, roundId: last.roundId }
  }
  const nr = nextRound(c, last.unitId, last.roundId)
  return nr ? { href: roundPath(language, nr.unitId, nr.roundId), ...nr } : null
}
