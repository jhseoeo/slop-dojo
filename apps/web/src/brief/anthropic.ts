// claude-haiku-5-5로 조건 쓰기를 채점한다 (설계 5). 실패는 모두 throw → 키만 보여 준다.
import { parseGrading } from '../grading/anthropic.ts'
import { askBriefGrader, briefGraderSystem, BriefOutputSchema, renderBriefInput, type BriefGrader } from './ai.ts'

export const anthropicBriefGrader: BriefGrader = async (req) => {
  const prompt = { system: briefGraderSystem(req.language), input: renderBriefInput(req), schema: BriefOutputSchema, maxTokens: 2000 }
  return askBriefGrader(req, async () => (await parseGrading(prompt)).conditions)
}
