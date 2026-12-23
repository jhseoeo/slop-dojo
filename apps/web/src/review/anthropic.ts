// claude-haiku-5-5로 리뷰 답을 채점한다 (설계 5.2). 실패는 모두 throw → 줄 위치 채점으로.
import { parseGrading } from '../grading/anthropic.ts'
import { AiOutputSchema, graderSystem, renderGradeInput, validateAiVerdicts, type ReviewGrader } from './ai.ts'

export const anthropicGrader: ReviewGrader = async (req) => {
  const out = await parseGrading({ system: graderSystem(req.language), input: renderGradeInput(req), schema: AiOutputSchema, maxTokens: 4000 })
  return validateAiVerdicts(req, out.marks)
}
