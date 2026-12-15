// 채점기 고르기. PROLANG_GRADER=fake면 가짜(e2e), 아니면 Anthropic (리뷰 grader.ts와 같은 규칙).
import 'server-only'
import type { BriefGrader } from './ai'
import { anthropicBriefGrader } from './anthropic'
import { fakeBriefGrader } from './fake'

export function getBriefGrader(): BriefGrader {
  return process.env.PROLANG_GRADER === 'fake' ? fakeBriefGrader : anthropicBriefGrader
}
