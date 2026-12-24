// Go, TypeScript, Python, Rust 용어를 한글로 직역하거나 옮기지 않는다 (DESIGN.md "용어 표기"). map, slice, zero value는 원어로 쓴다.
// 화면 문구(ko.json)와 콘텐츠·fixture의 한국어 텍스트, 그리고 저장소의 나머지 글(주석, 문서, testdata)을 훑는다.
import { execFileSync } from 'node:child_process'
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const ROOT = join(import.meta.dirname, '../../..')
const BANNED = /맵|슬라이스|영값|제로 ?값|구조체|수신자|용량|메소드|언디파인드|프로미스|어웨이트|스프레드|전개 ?연산자|유니온|제네릭|클로저/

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

// object는 TypeScript 글에서만 막는다. Go 글에는 "객체"가 다른 언어를 가리키는 일반 말로 나온다.
test('TypeScript lessons write object in the original', () => {
  const files = [...jsonFiles(join(ROOT, 'content/typescript')), ...jsonFiles(join(ROOT, 'apps/web/test/fixtures/content/typescript')), join(ROOT, 'apps/web/messages/ko.json')]
  expect(files.filter((f) => readFileSync(f, 'utf8').includes('객체'))).toEqual([])
})

// 굳은 음차라 다른 글에서는 막지 않지만, Python 글에서는 코드에 나오는 그대로 쓴다.
test('Python lessons write list, dict and the like in the original', () => {
  const files = [...jsonFiles(join(ROOT, 'content/python')), ...jsonFiles(join(ROOT, 'apps/web/test/fixtures/content/python'))]
  expect(files.length).toBeGreaterThan(15)
  const banned = /리스트|딕셔너리|튜플|제너레이터|이터레이터|코루틴|데이터 ?클래스|데코레이터|객체|얼리어스|파이썬/
  expect(files.filter((f) => banned.test(readFileSync(f, 'utf8')))).toEqual([])
})

test('Rust lessons write clone, trait and the like in the original', () => {
  const files = jsonFiles(join(ROOT, 'content/rust'))
  expect(files.length).toBeGreaterThan(5)
  const banned = /러스트|클론|트레이트|크레이트|패닉|벡터|이터레이터|차용|참조자|깊은 복사/
  expect(files.filter((f) => banned.test(readFileSync(f, 'utf8')))).toEqual([])
})

test('ko.json writes Go terms in the original', () => {
  expect(offenders([join(ROOT, 'apps/web/messages/ko.json')], false)).toEqual([])
})

// slice를 "배열 위의 창"이라고 옮긴 window 직역. 화면 문구의 브라우저 창은 괜찮아서 콘텐츠와 배열 이야기에서만 막는다.
const WINDOW = /(^|[\s*])창(?=이|은|을|만|과|의|\*|\s|$)/

test('slice is described as is, not as a window', () => {
  const files = [...jsonFiles(join(ROOT, 'content')), ...jsonFiles(join(ROOT, 'apps/web/test/fixtures/content'))]
  const bad = files.flatMap((f) => strings(JSON.parse(readFileSync(f, 'utf8')), true).filter((s) => WINDOW.test(s)))
  expect(bad).toEqual([])
  for (const f of ['apps/web/messages/ko.json', 'README.md']) expect(readFileSync(join(ROOT, f), 'utf8')).not.toMatch(/배열 위에?[^.\n]{0,4}창/)
})

test('content and fixtures write Go terms in the original', () => {
  const files = [...jsonFiles(join(ROOT, 'content')), ...jsonFiles(join(ROOT, 'apps/web/test/fixtures/content'))]
  expect(files.length).toBeGreaterThan(5)
  expect(offenders(files, true)).toEqual([])
})

// 말로는 안 쓰는 낱말 (SCHEMA.md "글에 쓰는 말"). 채점하는 모델이 읽는 글은 열린 뒤로 고칠 수 없어 뺀다.
const GRADED = /^\/(review\/issues\/\d+\/(explanation|instruction|gradingNote)|brief\/conditions)\//

test('text the grader does not read uses words people say', () => {
  const bad: string[] = []
  const walk = (v: unknown, path: string, file: string) => {
    if (typeof v === 'string') {
      if (/견(주|줘|준|줄|줬)|늘어놓/.test(v) && !GRADED.test(path)) bad.push(`${file.slice(ROOT.length + 1)}${path}`)
    } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}/${k}`, file)
  }
  const files = [...jsonFiles(join(ROOT, 'content')), ...jsonFiles(join(ROOT, 'apps/web/test/fixtures/content')), join(ROOT, 'apps/web/messages/ko.json')]
  for (const f of files) walk(JSON.parse(readFileSync(f, 'utf8')), '', f)
  expect(bad).toEqual([])
})

// 저장소 전체. 용량은 "다운로드 용량"처럼 Go와 상관없는 뜻으로도 쓰여서 여기서는 뺀다.
// docs/superpowers/는 날짜가 박힌 설계·계획 기록이라 그때 쓴 말을 그대로 둔다.
// 규칙을 정의하는 파일(용어표, 프롬프트, 이 테스트)은 쓰지 말아야 할 말을 예로 적는다.
const REPO_BANNED = /맵|슬라이스|영값|제로 ?값|구조체|수신자|메소드|언디파인드|프로미스|어웨이트|스프레드|전개 ?연산자|유니온|제네릭|클로저/
const REPO_SKIP = [
  /^docs\/superpowers\//,
  /^DESIGN\.md$/,
  /^CLAUDE\.md$/,
  /^pipeline\/internal\/generate\/prompts\/common\.md$/,
  /^apps\/web\/test\/terms\.test\.ts$/,
  /^apps\/web\/src\/grading\/(common|language|telling)\.ts$/, // 채점 지시문과 모델이 쓸 수 있는 말
  /^apps\/web\/test\/fixtures\/grading-recorded\.json$/, // 모델이 실제로 쓴 응답
  /^pnpm-lock\.yaml$/,
]

test('the rest of the repo writes Go terms in the original', () => {
  const files = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' })
    .split('\n')
    .filter((f) => /\.(md|json|ts|tsx|go|sh|mjs|css|ya?ml|txt|sql)$/.test(f) && !REPO_SKIP.some((r) => r.test(f)))
  expect(files.length).toBeGreaterThan(100)
  const bad = files.flatMap((f) =>
    readFileSync(join(ROOT, f), 'utf8')
      .split('\n')
      .flatMap((line, i) => (REPO_BANNED.test(line) ? [`${f}:${i + 1}: ${line.match(REPO_BANNED)![0]}`] : [])),
  )
  expect(bad).toEqual([])
})

// 리뷰 화면은 지문의 첫 문단 바로 뒤에 요청을 놓는다. 코드 설명이 첫 문단에 붙어 있으면 AI에게 시킨 말로 읽힌다 (SCHEMA.md).
test('a review opens with what was asked, notes about the code come after', () => {
  const bad = jsonFiles(join(ROOT, 'content'))
    .filter((f) => /\/review\.[^/]+\/problem\.json$/.test(f))
    .flatMap((f) => {
      const [intro, ...notes] = (JSON.parse(readFileSync(f, 'utf8')).prompt.ko as string).split('\n\n')
      return /받았다\. 보이는 테스트는 통과한다\.$/.test(intro!) && notes.every((n) => n.startsWith('- ')) ? [] : [f]
    })
  expect(bad).toEqual([])
})
