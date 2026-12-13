// 문제를 화면용 데이터로 바꾼다. 텍스트는 화면 언어로 고르고 코드는 하이라이트한다.
// 리뷰 정답 키(issues)는 넣지 않는다: 제출 전에는 클라이언트로 보내지 않는다.
import type { SourceFile } from '@prolang/go-runner'
import { highlightGo, type CodeFileView } from '../code/highlight.ts'
import type { Locale } from '../i18n/locale.ts'
import type { BundledProblem } from './build.ts'
import { pickText } from './text.ts'

export type ProblemView =
  | { id: string; type: 'card'; prompt: string; example: CodeFileView[]; expectedOutput: string }
  | { id: string; type: 'quiz'; prompt: string; code: CodeFileView[]; choices: string[]; answer: number; explanation: string }
  | {
      id: string
      type: 'write'
      prompt: string
      mode: 'blank' | 'function'
      starter: SourceFile[]
      tests: SourceFile[]
      explanation: string
    }
  | { id: string; type: 'review'; prompt: string; code: CodeFileView[]; issueCount: number }

async function highlightFiles(files: SourceFile[] = []): Promise<CodeFileView[]> {
  return Promise.all(files.map(async (f) => ({ name: f.name, lines: await highlightGo(f.content) })))
}

export async function toProblemView(p: BundledProblem, locale: Locale): Promise<ProblemView> {
  const base = { id: p.id, prompt: pickText(p.prompt, locale) }
  switch (p.type) {
    case 'card':
      return { ...base, type: 'card', example: await highlightFiles(p.files.example), expectedOutput: p.card.expectedOutput }
    case 'quiz':
      return {
        ...base,
        type: 'quiz',
        code: await highlightFiles(p.files.code),
        choices: p.quiz.choices,
        answer: p.quiz.answer,
        explanation: pickText(p.quiz.explanation, locale),
      }
    case 'write':
      return {
        ...base,
        type: 'write',
        mode: p.write.mode,
        starter: p.files.starter ?? [],
        tests: p.files.tests ?? [],
        explanation: pickText(p.write.explanation, locale),
      }
    case 'review':
      return { ...base, type: 'review', code: await highlightFiles(p.files.code), issueCount: p.review.issues.length }
  }
}
