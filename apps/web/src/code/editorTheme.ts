// 쓰기 문제 에디터(CodeMirror)의 문법 색. 읽기 화면의 shiki github-dark와 같은 색을 쓴다:
// 한 레슨 안에서 코드 패널마다 색이 다르면 라이브러리를 이어 붙인 화면처럼 보인다.
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language'
import { tags as t } from '@lezer/highlight'

const red = '#F97583' // 키워드, 연산자, 내장 타입
const blue = '#79B8FF' // 숫자, 상수, 호출하는 이름
const purple = '#B392F0' // 함수·타입 이름
const string = '#9ECBFF'
const comment = '#98A1AB' // github-dark 원래 값(#6A737D)은 대비가 모자라 highlight.ts와 같이 올렸다

export const editorHighlight = syntaxHighlighting(
  HighlightStyle.define([
    { tag: [t.keyword, t.operatorKeyword, t.controlKeyword, t.definitionKeyword, t.moduleKeyword, t.operator], color: red },
    { tag: t.standard(t.typeName), color: red },
    { tag: [t.typeName, t.definition(t.typeName)], color: purple },
    { tag: [t.function(t.variableName), t.function(t.definition(t.variableName))], color: purple },
    { tag: [t.number, t.bool, t.null, t.atom, t.constant(t.variableName)], color: blue },
    { tag: [t.string, t.special(t.string), t.character], color: string },
    { tag: [t.comment, t.lineComment, t.blockComment], color: comment },
  ]),
)
