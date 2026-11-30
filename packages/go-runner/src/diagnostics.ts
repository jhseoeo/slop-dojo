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
    if (m[4].trim() === 'too many errors') { last = null; continue }
    last = {
      file: m[1].startsWith('/work/') ? m[1].slice('/work/'.length) : m[1],
      line: Number(m[2]),
      column: Number(m[3]),
      message: m[4],
    }
    out.push(last)
  }
  return out
}
