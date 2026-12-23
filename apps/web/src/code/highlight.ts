// 코드를 줄 단위 토큰으로 바꾼다. 문법은 파일 이름의 확장자로 고른다 (서버에서만 부른다: 클라이언트 번들에 shiki를 싣지 않는다).
import { createHighlighterCore, type HighlighterCore } from 'shiki/core'
import { createJavaScriptRegexEngine } from 'shiki/engine/javascript'

export type Token = { content: string; style?: Record<string, string> } // color = 밝은 테마, --shiki-dark = 어두운 테마
export type HighlightedLine = { tokens: Token[] }
// change: 변경 리뷰에서 이 파일이 어떻게 바뀌었는지. new는 새 파일(added는 비운다), removed는 at번 줄 바로 위에 있던 없어진 줄.
export type FileChange = { status: 'new' | 'changed' | 'same'; added: number[]; removed: { at: number; line: HighlightedLine }[] }
export type CodeFileView = { name: string; lines: HighlightedLine[]; change?: FileChange }

const GRAMMARS: Record<string, string> = { ts: 'typescript', py: 'python' }

let highlighter: Promise<HighlighterCore> | undefined

function getHighlighter(): Promise<HighlighterCore> {
  highlighter ??= createHighlighterCore({
    themes: [import('shiki/themes/github-light.mjs'), import('shiki/themes/github-dark.mjs')],
    langs: [import('shiki/langs/go.mjs'), import('shiki/langs/typescript.mjs'), import('shiki/langs/python.mjs')],
    engine: createJavaScriptRegexEngine(),
  })
  return highlighter
}

// tokenizeTimeLimit: 우리가 쓴 짧은 파일만 칠하므로 시간 제한을 끈다. 켜 두면 바쁜 서버가 색을 빼고 돌려준다.
// 줄 수는 소스 줄 수와 같다: 끝 줄바꿈 뒤에 빈 줄을 만들지 않는다 (리뷰 정답의 줄 번호와 맞아야 한다).
export async function highlightCode(fileName: string, code: string): Promise<HighlightedLine[]> {
  const h = await getHighlighter()
  const src = code.endsWith('\n') ? code.slice(0, -1) : code
  const { tokens } = h.codeToTokens(src, { lang: GRAMMARS[fileName.slice(fileName.lastIndexOf('.') + 1)] ?? 'go', themes: { light: 'github-light', dark: 'github-dark' }, tokenizeTimeLimit: 0 })
  return tokens.map((line) => ({
    tokens: line.map((t) => ({ content: t.content, ...(t.htmlStyle ? { style: darkFix(t.htmlStyle as Record<string, string>) } : {}) })),
  }))
}

// github-dark의 주석 색(#6A737D)은 코드 바탕(--c-screen)에서 대비가 3.4:1이라 읽기 어렵다. 칠한 줄에서도 4.5:1을 넘는 회색으로 바꾼다.
function darkFix(style: Record<string, string>): Record<string, string> {
  return style['--shiki-dark']?.toUpperCase() === '#6A737D' ? { ...style, '--shiki-dark': '#98A1AB' } : style
}
