// Go 소스에서 import 경로를 뽑는다. 순수 함수(브라우저 안전).
type Tok = { kind: 'ident' | 'str' | 'punct'; value: string }

function tokenize(src: string): Tok[] {
  const toks: Tok[] = []
  const n = src.length
  let i = 0
  while (i < n) {
    const c = src[i]!
    if (c === '/' && src[i + 1] === '/') {
      while (i < n && src[i] !== '\n') i++
    } else if (c === '/' && src[i + 1] === '*') {
      const end = src.indexOf('*/', i + 2)
      i = end < 0 ? n : end + 2
    } else if (c === '"') {
      let j = i + 1
      let v = ''
      while (j < n && src[j] !== '"' && src[j] !== '\n') {
        if (src[j] === '\\' && j + 1 < n) { v += src[j]! + src[j + 1]!; j += 2 } else v += src[j++]!
      }
      toks.push({ kind: 'str', value: v })
      i = j + 1
    } else if (c === '`') {
      const end = src.indexOf('`', i + 1)
      const stop = end < 0 ? n : end
      toks.push({ kind: 'str', value: src.slice(i + 1, stop) })
      i = stop + 1
    } else if (c === "'") {
      let j = i + 1
      while (j < n && src[j] !== "'" && src[j] !== '\n') j += src[j] === '\\' ? 2 : 1
      i = j + 1
    } else if (/[A-Za-z_\u0080-￿]/.test(c)) {
      let j = i + 1
      while (j < n && /[A-Za-z0-9_\u0080-￿]/.test(src[j]!)) j++
      toks.push({ kind: 'ident', value: src.slice(i, j) })
      i = j
    } else if (/\s/.test(c)) {
      i++
    } else {
      toks.push({ kind: 'punct', value: c })
      i++
    }
  }
  return toks
}

const DECLS = new Set(['func', 'type', 'var', 'const'])

export function findImports(source: string): string[] {
  const toks = tokenize(source)
  const out: string[] = []
  const add = (p: string) => { if (!out.includes(p)) out.push(p) }
  let i = 0
  // package 절 건너뛰기
  while (i < toks.length && !(toks[i]!.kind === 'ident' && toks[i]!.value === 'package')) i++
  i += 2
  while (i < toks.length) {
    const t = toks[i]!
    if (t.kind === 'ident' && DECLS.has(t.value)) break
    if (t.kind === 'ident' && t.value === 'import') {
      i++
      const first = toks[i]
      if (first?.kind === 'punct' && first.value === '(') {
        i++
        for (let k = toks[i]; k && !(k.kind === 'punct' && k.value === ')'); k = toks[++i]) {
          if (k.kind === 'ident' && DECLS.has(k.value)) break // 닫히지 않은 그룹: 선언에서 멈춘다
          if (k.kind === 'str') add(k.value)
        }
        i++
      } else {
        // [alias] "path"
        if (first?.kind === 'ident' || (first?.kind === 'punct' && first.value === '.')) i++
        const p = toks[i]
        if (p?.kind === 'str') { add(p.value); i++ }
      }
    } else {
      i++
    }
  }
  return out
}
