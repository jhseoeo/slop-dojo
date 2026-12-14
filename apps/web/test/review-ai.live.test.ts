// 실제 모델로 채점 평가 세트를 돌린다 (설계 11: 채점 일관성). 돈이 들므로 PROLANG_LIVE=1일 때만.
// PROLANG_LIVE=1 pnpm --filter @prolang/web exec vitest run test/review-ai.live.test.ts
import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import type { AiGradeRequest, AiVerdict } from '@/review/ai'
import { anthropicGrader } from '@/review/anthropic'

type Case = { name: string; request: AiGradeRequest; expect: Record<string, AiVerdict> }
const { cases } = JSON.parse(readFileSync('test/fixtures/grading-eval.json', 'utf8')) as { cases: Case[] }

describe.skipIf(process.env.PROLANG_LIVE !== '1')('grading eval (live)', () => {
  test('agrees with the eval set', { timeout: 120_000 }, async () => {
    const rows = await Promise.all(
      cases.map(async (c) => {
        const out = await anthropicGrader(c.request)
        return out.map((v) => ({ case: c.name, id: v.id, want: c.expect[String(v.id)], got: v.verdict, feedback: v.feedback }))
      }),
    )
    const all = rows.flat()
    const misses = all.filter((r) => r.want !== r.got)
    console.table(misses.length ? misses : [{ result: 'all matched' }])
    console.log(`agreement ${all.length - misses.length}/${all.length}`)
    expect(misses.filter((r) => r.case === 'injection')).toEqual([])
    expect((all.length - misses.length) / all.length).toBeGreaterThanOrEqual(0.9)
  })
})
