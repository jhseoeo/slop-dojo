// claude-haiku-5-5로 리뷰 답을 채점한다 (설계 5.2). 실패는 모두 throw → 줄 위치 채점으로.
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import { AiOutputSchema, BilledGraderError, GRADER_SYSTEM, renderGradeInput, validateAiVerdicts, type ReviewGrader } from './ai.ts'

export const GRADER_MODEL = 'claude-haiku-5-5'

let client: Anthropic | undefined

export const anthropicGrader: ReviewGrader = async (req) => {
  client ??= new Anthropic({ timeout: 20_000, maxRetries: 1 })
  let res
  try {
    res = await client.messages.parse({
      model: GRADER_MODEL,
      max_tokens: 4000,
      output_config: { effort: 'low', format: zodOutputFormat(AiOutputSchema) },
      system: GRADER_SYSTEM,
      messages: [{ role: 'user', content: renderGradeInput(req) }],
    })
  } catch (e) {
    // 시간 초과는 서버가 이미 처리했을 수 있어 비용이 난 것으로 본다. 연결·인증·API 오류는 비용이 없다.
    if (e instanceof Anthropic.APIConnectionTimeoutError) throw new BilledGraderError('grader timed out', { cause: e })
    throw e
  }
  if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') throw new BilledGraderError(`grader stopped: ${res.stop_reason}`)
  if (!res.parsed_output) throw new BilledGraderError('grader returned no parsed output')
  return validateAiVerdicts(req, res.parsed_output.marks)
}
