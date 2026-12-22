// 실제 모델을 부르는 테스트의 안전장치. fetch를 감싸서 재시도와 실패까지 센다. 횟수는 파일에 남아 여러 번 돌려도 이어진다.
// 한도에 닿으면 보내지 않고 던진다. 채점 모델이 아니거나 Claude API가 아닌 주소로 가는 요청도 막는다. 헤더(키)는 어디에도 남기지 않는다.
import { AsyncLocalStorage } from 'node:async_hooks'
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { GRADER_MODEL } from '@/grading/anthropic'

export const caseName = new AsyncLocalStorage<string>()

export function installCallCap(dir: string, max: number): { used: () => number } {
  mkdirSync(dir, { recursive: true })
  const counter = join(dir, 'count')
  const used = () => {
    if (!existsSync(counter)) return 0
    const n = Number(readFileSync(counter, 'utf8'))
    if (!Number.isInteger(n) || n < 0) throw new Error('live call counter is broken')
    return n
  }
  const real = globalThis.fetch
  globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : String(input))
    if (url.protocol !== 'https:' || url.host !== 'api.anthropic.com') throw new Error(`live test blocked a request to ${url.host}`)
    const body = JSON.parse(String(init?.body)) as { model: string; messages: { content: string }[] }
    if (url.pathname !== '/v1/messages' || body.model !== GRADER_MODEL) throw new Error(`live test blocked ${url.pathname} ${body.model}`)
    const n = used() + 1
    if (n > max) throw new Error(`live call cap reached (${max})`)
    writeFileSync(counter, String(n)) // 보내기 전에 센다
    const log = (r: object) =>
      appendFileSync(join(dir, 'calls.jsonl'), JSON.stringify({ n, case: caseName.getStore() ?? null, input: body.messages[0]!.content, ...r }) + '\n')
    try {
      const res = await real(input, init)
      log({ status: res.status, response: await res.clone().json().catch(() => null) })
      return res
    } catch (e) {
      log({ error: e instanceof Error ? e.name : 'unknown' })
      throw e
    }
  }
  return { used }
}
