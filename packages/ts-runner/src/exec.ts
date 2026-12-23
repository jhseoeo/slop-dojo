// 변환된 모듈을 돌린다. 브라우저의 격리된 워커(workers/sandbox.worker.ts)와 파이프라인 검증(host/cli.ts)이 같은 코드를 쓴다.
// 이 코드는 돌릴 코드와 같은 자리에 있다. 막는 일은 iframe과 CSP가 하고(src/sandbox.ts), 시간 제한은 밖에서 건다.
import type { TestCaseResult } from '@prolang/runner'
import {
  ASYMMETRIC_MATCHERS_OBJECT,
  getState,
  JestAsymmetricMatchers,
  JestChaiExpect,
  JestExtend,
  setState,
  type ExpectStatic,
} from '@vitest/expect'
import * as chai from 'chai'
import { format, inspect } from 'node-inspect-extracted'
import type { Module } from './compile.ts'

export type Stream = 'stdout' | 'stderr'
export type ExecInput = { modules: Module[]; entries: string[]; maxOutputBytes: number } // entries: main.ts 하나, 또는 테스트 파일들
export type ExecHooks = {
  output(stream: Stream, chunk: string): void
  test(result: TestCaseResult): void
  truncated(): void // 출력이 상한을 넘었다. 밖에서 멈춘다
  onStray(report: (error: unknown) => void): void // 아무도 잡지 않은 에러와 reject
  // 식(함수 하나)을 계산한다. 에러 스택에 name이 파일 이름으로 나와야 한다. 스택에 다른 이름이 남는 엔진은 stackNames로 바꾼다.
  evaluate(name: string, expression: string): unknown
  stackNames?: (stack: string) => string
}
type Body = () => void | Promise<void>

const encoder = new TextEncoder()
// 브라우저의 타이머는 this가 전역일 때만 돈다.
const native = {
  setTimeout: globalThis.setTimeout.bind(globalThis),
  setInterval: globalThis.setInterval.bind(globalThis),
  clearTimeout: globalThis.clearTimeout.bind(globalThis),
}
const macrotask = () => new Promise<void>((done) => native.setTimeout(done, 0))

// 끝난 코드. 잡히지 않은 에러가 있으면 1이다. 테스트가 실패한 것도 1이다 (go test, vitest와 같다).
export async function execute(input: ExecInput, hooks: ExecHooks): Promise<number> {
  const output = limitedOutput(input.maxOutputBytes, hooks)
  const timers = trackTimers()
  const describeError = errorFormatter(input.modules, hooks.stackNames)
  let failed = false
  let stray = (error: unknown) => {
    failed = true
    timers.wake()
    output('stderr', `Uncaught ${describeError(error)}\n`)
  }
  hooks.onStray((e) => stray(e))
  timers.onError((e) => stray(e))
  installConsole(output)

  const tests: { name: string; body: Body }[] = []
  try {
    await loadModules(input, hooks, { vitest: testApi(tests) })
  } catch (e) {
    stray(e)
    return 1
  }

  for (const { name, body } of tests) {
    const lines: string[] = []
    const errors: unknown[] = []
    const outer = stray
    output.tee = (chunk) => lines.push(chunk)
    stray = (e) => errors.push(e)
    try {
      if (!(await finishes(body, timers))) errors.push(new Error('this test never finished: it waits for a Promise that nothing settles'))
    } catch (e) {
      errors.push(e)
    }
    await macrotask() // 버려 둔 reject는 다음 차례에야 알려 온다
    await macrotask()
    stray = outer
    output.tee = undefined
    if (errors.length > 0) failed = true
    hooks.test({ name, passed: errors.length === 0, output: (lines.join('') + errors.map((e) => describeError(e) + '\n').join('')).trimEnd() })
  }

  // 테스트가 아니면 Node처럼 남은 타이머가 끝날 때까지 기다린다.
  if (tests.length === 0) while (!failed && timers.pending() > 0) await timers.change()
  await macrotask()
  await macrotask()
  return failed ? 1 : 0
}

// 본문이 끝나면 true. 기다릴 타이머도 없는데 끝나지 않았으면 false (바깥에서 끝내 줄 것이 없다).
async function finishes(body: Body, timers: Timers): Promise<boolean> {
  let settled = false
  const run = (async () => body())().finally(() => {
    settled = true
  })
  const stuck = (async () => {
    for (;;) {
      await macrotask()
      if (settled) return
      if (timers.pending() > 0) await timers.change()
      else {
        await macrotask()
        if (!settled && timers.pending() === 0) return
      }
    }
  })()
  await Promise.race([run, stuck])
  return settled
}

// ---- 모듈 ----

type Exports = Record<string, unknown>

// import 순서대로 불러 온다. 모듈마다 async 함수라서 최상위 await가 있어도 그 모듈이 끝난 뒤에 쓰는 쪽이 돈다.
async function loadModules({ modules, entries }: ExecInput, hooks: ExecHooks, builtins: Record<string, Exports>): Promise<void> {
  const byName = new Map(modules.map((m) => [m.name, m]))
  const loaded = new Map<string, Exports>()
  const load = async (name: string): Promise<void> => {
    const m = byName.get(name)
    if (!m || loaded.has(name)) return
    const exports: Exports = {}
    loaded.set(name, exports)
    for (const [, spec] of m.js.matchAll(/\brequire\("([^"]+)"\)/g)) await load(fileOf(spec!))
    const require = (spec: string) => {
      const found = builtins[spec] ?? loaded.get(fileOf(spec))
      if (!found) throw new Error(`Cannot find module '${spec}'`)
      return found
    }
    // 앞에 줄을 더하지 않아야 에러의 줄 번호가 맞는다.
    const run = hooks.evaluate(name, `(async function (exports, require) {${m.js}\n})`) as (e: Exports, r: typeof require) => Promise<void>
    await run(exports, require)
  }
  for (const e of entries) await load(e)
}

const fileOf = (spec: string) => `${spec.replace(/^\.\//, '')}.ts`

// ---- 테스트 ----

function testApi(tests: { name: string; body: Body }[]): Exports {
  let prefix = ''
  const test = (name: string, body: Body) => {
    tests.push({ name: prefix + name, body })
  }
  const describe = (name: string, body: () => void) => {
    const outer = prefix
    prefix += `${name} > `
    try {
      body()
    } finally {
      prefix = outer
    }
  }
  return { test, it: test, describe, expect: createExpect() }
}

// vitest가 expect를 만드는 방식 그대로다. 모의 함수와 스냅숏은 뺐다.
function createExpect(): unknown {
  chai.use(JestExtend)
  chai.use(JestChaiExpect)
  chai.use(JestAsymmetricMatchers)
  chai.config.truncateThreshold = 0 // 값이 길어도 줄이지 않는다
  const expect = ((value: unknown, message?: string) => chai.expect(value, message)) as unknown as ExpectStatic
  Object.assign(expect, chai.expect, (globalThis as Record<symbol, unknown>)[ASYMMETRIC_MATCHERS_OBJECT])
  setState({ assertionCalls: 0, isExpectingAssertions: false, isExpectingAssertionsError: null, expectedAssertionsNumber: null, expectedAssertionsNumberErrorGen: null }, expect)
  expect.getState = () => getState(expect)
  expect.setState = (s) => setState(s, expect)
  return expect
}

// ---- 출력 ----

type Output = ((stream: Stream, chunk: string) => void) & { tee?: ((chunk: string) => void) | undefined }

function limitedOutput(max: number, hooks: ExecHooks): Output {
  let left = max
  const output: Output = (stream, chunk) => {
    if (left < 0) return
    const bytes = encoder.encode(chunk)
    left -= bytes.length
    const kept = left < 0 ? new TextDecoder().decode(bytes.subarray(0, bytes.length + left)).replace(/�+$/, '') : chunk
    output.tee?.(kept)
    hooks.output(stream, kept)
    if (left < 0) {
      hooks.truncated()
      throw new Error('output limit')
    }
  }
  return output
}

function installConsole(output: Output): void {
  const to = (stream: Stream) => (...args: unknown[]) => output(stream, `${format(...args)}\n`)
  globalThis.console = { log: to('stdout'), info: to('stdout'), debug: to('stdout'), warn: to('stderr'), error: to('stderr') } as unknown as Console
}

// 에러를 사람이 읽을 글로: 이름, 메시지, 원인, 학습 코드의 위치. 엔진마다 다른 스택 글에서 파일 이름과 줄만 뽑는다.
function errorFormatter(modules: Module[], stackNames = (stack: string) => stack): (e: unknown) => string {
  const byName = new Map(modules.map((m) => [m.name, m]))
  return (e) => {
    if (!(e instanceof Error)) return inspect(e)
    const cause = e.cause === undefined ? '' : `\n  [cause]: ${e.cause instanceof Error ? `${e.cause.name}: ${e.cause.message}` : inspect(e.cause)}`
    const frames: string[] = []
    for (const [, file, line] of stackNames(e.stack ?? '').matchAll(/([\w.-]+\.ts):(\d+)(?::\d+)?/g)) {
      const at = byName.get(file!)?.lines[Number(line) - 1]
      if (at !== undefined && frames.length < 5) frames.push(`\n    at ${file}:${at}`)
    }
    return `${e.name}: ${e.message}${cause}${[...new Set(frames)].join('')}`
  }
}

// ---- 타이머 ----

type Timers = { pending(): number; change(): Promise<void>; wake(): void; onError(f: (e: unknown) => void): void }

// 남은 타이머를 센다. 이 자리의 비동기 일은 타이머와 Promise뿐이라 타이머가 없으면 더 일어날 일이 없다.
function trackTimers(): Timers {
  const active = new Map<number, ReturnType<typeof setTimeout>>()
  let next = 1
  let waiting: (() => void)[] = []
  let report: (e: unknown) => void = () => undefined
  const changed = () => {
    const w = waiting
    waiting = []
    for (const f of w) f()
  }
  const call = (f: (...a: unknown[]) => void, args: unknown[]) => {
    try {
      f(...args)
    } catch (e) {
      report(e)
    } finally {
      changed()
    }
  }
  const clear = (id: number | undefined) => {
    if (id === undefined || !active.has(id)) return
    native.clearTimeout(active.get(id))
    active.delete(id)
    changed()
  }
  const g = globalThis as unknown as Record<string, unknown>
  g.setTimeout = (f: () => void, ms?: number, ...args: unknown[]) => {
    const id = next++
    active.set(id, native.setTimeout(() => (active.delete(id), call(f, args)), ms))
    return id
  }
  g.setInterval = (f: () => void, ms?: number, ...args: unknown[]) => {
    const id = next++
    active.set(id, native.setInterval(() => call(f, args), ms))
    return id
  }
  g.clearTimeout = clear
  g.clearInterval = clear
  return {
    pending: () => active.size,
    change: () => new Promise((done) => waiting.push(done)),
    wake: changed,
    onError: (f) => {
      report = f
    },
  }
}
