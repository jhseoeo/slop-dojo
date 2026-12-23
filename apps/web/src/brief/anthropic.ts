// claude-haiku-5-5로 조건 쓰기를 채점한다 (설계 5). 실패는 모두 throw → 키만 보여 준다.
import { parseGrading } from '../grading/anthropic.ts'
import { briefGraderSystem, BriefOutputSchema, renderBriefInput, validateBriefVerdicts, type BriefGrader } from './ai.ts'

export const anthropicBriefGrader: BriefGrader = async (req) => {
  const out = await parseGrading({ system: briefGraderSystem(req.language), input: renderBriefInput(req), schema: BriefOutputSchema, maxTokens: 2000 })
  return validateBriefVerdicts(req, out.conditions)
}
