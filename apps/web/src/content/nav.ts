import type { Curriculum } from './schema.ts'

// 같은 단원의 다음 회차, 없으면 다음 단원의 첫 회차, 없으면 null.
export function nextRound(c: Curriculum, unitId: string, roundId: string): { unitId: string; roundId: string } | null {
  const ui = c.units.findIndex((u) => u.id === unitId)
  const unit = c.units[ui]
  if (!unit) return null
  const ri = unit.rounds.findIndex((r) => r.id === roundId)
  if (ri < 0) return null
  const sameUnit = unit.rounds[ri + 1]
  if (sameUnit) return { unitId, roundId: sameUnit.id }
  const nextUnit = c.units[ui + 1]
  const first = nextUnit?.rounds[0]
  return nextUnit && first ? { unitId: nextUnit.id, roundId: first.id } : null
}
