import { createHash } from 'node:crypto'
import { expect, test } from 'vitest'
import { briefGraderSystem } from '@/brief/ai'
import { withoutAnswer } from '@/grading/common'
import { LANGUAGES } from '@/languages'
import { graderSystem } from '@/review/ai'

const sha256 = (s: string) => createHash('sha256').update(s).digest('hex')

// Go 지시문은 실제 모델로 판정을 확인한 글이다. 다른 언어 때문에 한 글자도 바뀌면 안 된다.
// 일부러 고칠 때는 grading.live.test.ts로 판정을 다시 확인하고 해시를 바꾼다.
test('what the grader is told about Go stays byte for byte the same', () => {
  expect(sha256(graderSystem('go'))).toBe('70f1ca3a5fb3104639d96f062a37c5dc9f0847c1d97eedcd783c7fa4cf833fb0')
  expect(sha256(briefGraderSystem('go'))).toBe('967fdaf635b4ba12cf8bc8d8e7f9ca32dca59ad2e3012ac96212be419a383550')
})

test('the TypeScript instructions say nothing about Go', () => {
  for (const system of [graderSystem('typescript'), briefGraderSystem('typescript')]) {
    expect(system).toContain('TypeScript')
    expect(system).not.toMatch(/\bGo\b|\bslices?\b|\bnil\b|\bstruct\b|zero value/)
  }
})

test('every open language can be graded', () => {
  for (const l of LANGUAGES.filter((l) => l.status === 'open')) expect(graderSystem(l.id)).toContain(l.name)
  expect(() => graderSystem('rust')).toThrow()
})

test.each([
  ['비밀번호가 화면에 나와', '타입을 적어도 값은 그대로라는 점이 빠졌어요.'],
  ['알림이 세 번 와', '세 요청이 동시에 확인을 지나간다는 점을 봐야 해요.'],
  ['원래 목록 순서가 바뀌어', 'Both variables hold the same reference.'],
])('TypeScript: feedback that tells the answer is dropped (%s)', (learner, feedback) => {
  expect(withoutAnswer(feedback, learner, [], 'typescript')).toBe('')
  expect(withoutAnswer('알림이 여러 번 온다는 결과는 맞게 봤어요.', learner, [], 'typescript')).not.toBe('')
})
