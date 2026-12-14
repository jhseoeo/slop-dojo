// 홈의 "이어서 하기" 목적지. 끝내지 않은 회차면 그 단계, 끝냈으면 다음 회차.
import { nextRound } from '../content/nav.ts'
import type { Curriculum } from '../content/schema.ts'
import type { LastPosition } from './repo.ts'

export function continueTarget(c: Curriculum, last: LastPosition | null): { href: string; unitId: string; roundId: string } | null {
  if (!last) return null
  const exists = c.units.some((u) => u.id === last.unitId && u.rounds.some((r) => r.id === last.roundId))
  if (!exists) return null
  if (!last.completed) {
    return { href: `/learn/${last.unitId}/${last.roundId}?step=${last.step}`, unitId: last.unitId, roundId: last.roundId }
  }
  const nr = nextRound(c, last.unitId, last.roundId)
  return nr ? { href: `/learn/${nr.unitId}/${nr.roundId}`, ...nr } : null
}
