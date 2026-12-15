// claude-haiku-5-5로 채점한다 (설계 5.2). 실패는 모두 throw → 부르는 쪽이 대체 채점으로.
import Anthropic from '@anthropic-ai/sdk'
import { zodOutputFormat } from '@anthropic-ai/sdk/helpers/zod'
import type { z } from 'zod'
import { BilledGraderError } from './common.ts'

export const GRADER_MODEL = 'claude-haiku-5-5'

let client: Anthropic | undefined

// 구조화 출력으로 한 번 부르고 파싱한 값을 돌려준다. 값이 요청과 맞는지는 부르는 쪽이 본다.
export async function parseGrading<S extends z.ZodType>(req: { system: string; input: string; schema: S; maxTokens: number }): Promise<z.infer<S>> {
  client ??= new Anthropic({ timeout: 20_000, maxRetries: 1 })
  let res
  try {
    res = await client.messages.parse({
      model: GRADER_MODEL,
      max_tokens: req.maxTokens,
      output_config: { effort: 'low', format: zodOutputFormat(req.schema) },
      system: req.system,
      messages: [{ role: 'user', content: req.input }],
    })
  } catch (e) {
    // 시간 초과는 서버가 이미 처리했을 수 있어 비용이 난 것으로 본다. 연결·인증·API 오류는 비용이 없다.
    if (e instanceof Anthropic.APIConnectionTimeoutError) throw new BilledGraderError('grader timed out', { cause: e })
    throw e
  }
  if (res.stop_reason === 'refusal' || res.stop_reason === 'max_tokens') throw new BilledGraderError(`grader stopped: ${res.stop_reason}`)
  if (!res.parsed_output) throw new BilledGraderError('grader returned no parsed output')
  return res.parsed_output as z.infer<S>
}
