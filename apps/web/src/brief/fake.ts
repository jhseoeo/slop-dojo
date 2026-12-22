// e2e·테스트용 가짜 채점기. i번째 줄의 표지가 조건 i의 판정이다: [ok] → covered, [partial] → partial, 그 밖(줄이 없어도) → missed. [quiet]면 피드백이 없다(정답을 말해서 걸러진 경우).
import type { BriefConditionVerdict, BriefGrader } from './ai.ts'

export const fakeBriefGrader: BriefGrader = async (req) =>
  req.conditions.map((_, i): BriefConditionVerdict => {
    const line = req.lines[i] ?? ''
    const verdict = line.includes('[ok]') ? 'covered' : line.includes('[partial]') ? 'partial' : 'missed'
    return { condition: i, verdict, line: verdict === 'missed' ? null : i + 1, feedback: line.includes('[quiet]') ? '' : `fake ${verdict}` }
  })
