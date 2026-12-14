// claude-haiku-5-5로 리뷰 답을 채점한다 (설계 5.2). 실패는 모두 throw → 줄 위치 채점으로.
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { AiOutputSchema, GRADER_SYSTEM, renderGradeInput, validateAiVerdicts, type ReviewGrader } from './ai.ts'

export const GRADER_MODEL = 'claude-haiku-5-5'

let client: Anthropic | undefined

export const anthropicGrader: ReviewGrader = async (req) => {
  client ??= new Anthropic({ timeout: 20_000, maxRetries: 1 })
  const res = await client.messages.parse({
    model: GRADER_MODEL,
    max_tokens: 4000,
    output_config: { effort: 'low', format: zodOutputFormat(AiOutputSchema) },
    system: GRADER_SYSTEM,
    messages: [{ role: 'user', content: renderGradeInput(req) }],
  })
  if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') throw new Error(`grader stopped: ${res.stop_reason}`)
  if (!res.parsed_output) throw new Error('grader returned no parsed output')
  return validateAiVerdicts(req, res.parsed_output.marks)
}
