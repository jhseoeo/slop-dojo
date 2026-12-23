// 실제 모델로 채점 사례(fixtures/grading-cases.json)를 돌린다. 저장한 응답으로 돈 안 들이고 보는 것은 grading-recorded.test.ts.
// 돈이 들므로 PROLANG_LIVE=1일 때만 돈다. 부른 횟수는 PROLANG_LIVE_DIR에 쌓이고 PROLANG_LIVE_MAX(기본 0)에서 멈춘다.
// PROLANG_LIVE=1 PROLANG_LIVE_MAX=60 PROLANG_LIVE_DIR=/tmp/live pnpm --filter @prolang/web exec vitest run test/grading.live.test.ts
// PROLANG_LIVE_ONLY=이름|이름: 그 사례만. 같은 이름을 여러 번 쓰면 그만큼 돌린다 (판정이 흔들리는지 볼 때). 결과는 PROLANG_LIVE_DIR의 results.jsonl, 응답 원문은 calls.jsonl에 쌓인다.
import { appendFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { anthropicBriefGrader } from '@/brief/anthropic'
import { anthropicGrader } from '@/review/anthropic'
import { caseRunner, gradingCases, wanted, type GradingResult } from './helpers/grading-cases.ts'
import { caseName, installCallCap } from './helpers/live-calls.ts'

describe.skipIf(process.env.PROLANG_LIVE !== '1')('grading cases (live)', () => {
  test('grades every case', { timeout: 600_000 }, async () => {
    const dir = process.env.PROLANG_LIVE_DIR
    if (!dir) throw new Error('PROLANG_LIVE_DIR is required')
    const calls = installCallCap(dir, Number(process.env.PROLANG_LIVE_MAX ?? 0))
    const byName = new Map(gradingCases.map((c) => [c.name, c]))
    const queue = (process.env.PROLANG_LIVE_ONLY?.split('|') ?? [...byName.keys()]).map((n) => {
      const c = byName.get(n)
      if (!c) throw new Error(`no grading case named ${n}`)
      return c
    })
    const run = await caseRunner()
    const misses: string[] = []
    let answers = 0
    const worker = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const { name } = c
        // 한 사례가 던져도 나머지는 돈다. 여기서 멈추면 이미 보낸 호출의 응답까지 잃는다.
        const r = await caseName
          .run(name, () => run(c!, { review: anthropicGrader, brief: anthropicBriefGrader }))
          .catch((e: unknown): GradingResult => ({ name, fallback: String(e), got: [] }))
        appendFileSync(join(dir, 'results.jsonl'), JSON.stringify(r) + '\n')
        wanted(c).forEach((want, k) => {
          answers++
          const got = r.got[k]
          if (got?.verdict !== want) misses.push(`${name} #${k}: want ${want}, got ${got?.verdict ?? r.fallback}: ${got?.feedback ?? ''}`)
        })
      }
    }
    await Promise.all([worker(), worker(), worker(), worker()])
    console.log([`matched ${answers - misses.length}/${answers}, calls used so far ${calls.used()}`, ...misses].join('\n'))
    expect(misses.length / answers).toBeLessThanOrEqual(0.1)
  })
})
