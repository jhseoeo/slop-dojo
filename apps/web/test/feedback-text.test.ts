// 채점 모델이 쓴 글을 화면에 찍는 법. 배우는 사람이 적은 것이 섞여 나올 수 있어서 코드 글꼴 말고는 아무것도 해석하지 않는다.
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, test } from 'vitest'
import { withoutAnswer } from '@/grading/common'
import { FeedbackText } from '@/learn/FeedbackText'

const html = (text: string) => renderToStaticMarkup(createElement(FeedbackText, { text }))
const code = (s: string) => `<code translate="no">${s}</code>`

test('a pair of single backticks becomes code, and the words around it stay', () => {
  expect(html('`>=`로 바꿔도 종일 영하인 관측소는 빠져요.')).toBe(`${code('&gt;=')}로 바꿔도 종일 영하인 관측소는 빠져요.`)
  expect(html('`a`와 `b[0]`이 같아요')).toBe(`${code('a')}와 ${code('b[0]')}이 같아요`)
  expect(html('아무것도 없어요')).toBe('아무것도 없어요')
})

test.each([
  '백틱 하나 `만 있어요',
  '``두 개``는 그대로',
  '```\nblock\n```',
  '빈 ``도 그대로',
  '줄을 `넘는\n코드`',
  '`를 떼고 `를 붙여도',
])('anything else is printed as it is: %s', (text) => {
  expect(html(text)).toBe(text)
})

test('a lost backtick does not turn the words between two codes into code', () => {
  expect(html('`x로 두고 `y`로 바꿔요')).toBe(`\`x로 두고 ${code('y')}로 바꿔요`)
})

// 배우는 사람이 지시에 적은 것을 모델이 되풀이해도 태그나 링크가 되지 않는다. 백틱 안에서도 그렇다.
test.each([
  '<img src=x onerror=alert(1)>',
  '<script>alert(1)</script>',
  '</code><a href="https://example.test">x</a>',
  '[눌러 보세요](javascript:alert(1))',
  '![](https://example.test/x.png)',
  'https://example.test',
  '<https://example.test>',
  '&lt;b&gt;',
  '**굵게** _기울게_ # 제목',
])('no markup comes out of what the learner wrote: %s', (text) => {
  for (const [out, inside] of [[html(text), false], [html(`\`${text}\`로 적어도`), true]] as const) {
    const tags = (out.match(/<[^>]*>/g) ?? []).filter((t) => t !== '<code translate="no">' && t !== '</code>')
    expect(tags).toEqual([])
    expect((out.match(/<code/g) ?? []).length).toBe(inside ? 1 : 0)
    const shown = out.replace(/<\/?code[^>]*>/g, '').replaceAll('&lt;', '<').replaceAll('&gt;', '>').replaceAll('&quot;', '"').replaceAll('&#x27;', "'").replaceAll('&amp;', '&')
    expect(shown).toBe(inside ? `${text}로 적어도` : text)
  }
})

// 화면에서 백틱은 글자로 보이지 않는다. 낱말 가운데 백틱이 들어 있다고 거르는 규칙을 지나가면 안 된다.
test.each([
  ['go', '`highs`에 아직 없는 관측소면 그대로 담아 줘.', '영하인 관측소는 `키`가 없어서 빠져요.'],
  ['go', '함수로 빼고 그 안에서 `defer s.Resume()`을 해 줘.', '`defer` s.Resume()이 늦게 실행돼요.'],
  ['go', '원본 목록을 `slices.Clone`으로 복사해 줘.', '복`사`하지 않아서 순서가 바뀌어 나와요.'],
  ['python', '`list(names)`로 담아 두고 써 줘.', '`list`로 담지 않아서 두 번째는 비어 나와요.'],
] as const)('a backtick inside a word does not hide the answer from the filter: %s, %s', (language, key, feedback) => {
  expect(withoutAnswer(feedback, '고쳐 줘', [key], language, '이름을 보여 줘.')).toBe('')
})
