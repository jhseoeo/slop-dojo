// 채점 모델이 쓴 글. 배우는 사람의 답이 섞여 나올 수 있어서 Markdown으로 읽지 않는다: 짝이 맞는 백틱 하나짜리만 코드 글꼴로, 나머지는 글자 그대로.
import { Fragment } from 'react'

// 앞뒤가 빈칸이면 코드가 아니라 짝을 잃은 백틱 둘이다 ("` 를 붙이면 `").
const CODE = /(?<!`)`(?![\s`])([^`\n]*[^`\s])`(?!`)/

export function FeedbackText({ text }: { text: string }) {
  // split은 괄호로 잡은 것을 홀수 자리에 넣어 준다.
  return text.split(CODE).map((part, i) =>
    i % 2 === 1 ? (
      <code key={i} translate="no">
        {part}
      </code>
    ) : (
      <Fragment key={i}>{part}</Fragment>
    ),
  )
}
