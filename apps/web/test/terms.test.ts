// Go 용어를 한글로 직역하거나 옮기지 않는다 (DESIGN.md "용어 표기"). map, slice, zero value는 원어로 쓴다.
// 화면 문구(ko.json)와 콘텐츠·fixture의 한국어 텍스트를 훑는다.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const ROOT = join(import.meta.dirname, '../../..')
const BANNED = /맵|슬라이스|영값|제로 ?값|구조체|수신자|용량|메소드/

function strings(v: unknown, koOnly: boolean, out: string[] = []): string[] {
  if (typeof v === 'string') {
    if (!koOnly) out.push(v)
  } else if (Array.isArray(v)) {
    for (const x of v) strings(x, koOnly, out)
  } else if (v && typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (koOnly && k === 'ko' && typeof x === 'string') out.push(x)
      else strings(x, koOnly, out)
    }
  }
  return out
}

function jsonFiles(dir: string): string[] {
  return (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.json')).map((f) => join(dir, f))
}

function offenders(files: string[], koOnly: boolean): string[] {
  return files.flatMap((f) =>
    strings(JSON.parse(readFileSync(f, 'utf8')), koOnly)
      .filter((s) => BANNED.test(s))
      .map((s) => `${f.slice(ROOT.length + 1)}: ${s.match(BANNED)![0]} in "${s.slice(0, 60)}"`),
  )
}

test('ko.json writes Go terms in the original', () => {
  expect(offenders([join(ROOT, 'apps/web/messages/ko.json')], false)).toEqual([])
})

test('content and fixtures write Go terms in the original', () => {
  const files = [...jsonFiles(join(ROOT, 'content')), ...jsonFiles(join(ROOT, 'apps/web/test/fixtures/content'))]
  expect(files.length).toBeGreaterThan(5)
  expect(offenders(files, true)).toEqual([])
})
