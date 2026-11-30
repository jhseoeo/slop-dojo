import type { Diagnostic } from './types'

// "/work/main.go:7:17: msg" (또는 "link.go:4:5: msg") 형식의 컴파일러 stderr 파싱.
const LINE = /^(\S+?\.go):(\d+):(\d+): (.*)$/

export function parseDiagnostics(raw: string): Diagnostic[] {
  const out: Diagnostic[] = []
  let last: Diagnostic | null = null
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith('\t')) {
      if (last) last.message += '\n' + line.slice(1)
      continue
    }
    const m = LINE.exec(line)
    if (!m) { last = null; continue }
    const [, path = '', ln = '', col = '', message = ''] = m
    if (message.trim() === 'too many errors') { last = null; continue }
    const d: Diagnostic = {
      file: path.startsWith('/work/') ? path.slice('/work/'.length) : path,
      line: Number(ln),
      column: Number(col),
      message,
    }
    out.push(d)
    last = d
  }
  return out
}
