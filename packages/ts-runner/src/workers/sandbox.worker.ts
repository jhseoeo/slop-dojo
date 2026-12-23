// 학습 코드를 돌리는 워커. scripts/build.ts가 파일 하나(sandbox.js)로 묶고, 격리된 iframe이 blob으로 띄운다 (sandbox.ts).
// 첫 메시지로 받은 port로만 바깥과 이야기한다. 실행마다 새로 만들고 버린다.
import { errorMessage } from '@prolang/runner'
import { execute } from '../exec.ts'
import type { SandboxRequest, SandboxResponse, WorkerScope } from '../protocol.ts'

declare function importScripts(url: string): void

const scope = self as unknown as WorkerScope

// eval로 돌리면 WebKit의 스택에 파일 이름이 나오지 않는다. blob 파일로 읽히고 그 주소를 이름으로 되돌린다.
const urls = new Map<string, string>()
function evaluate(name: string, expression: string): unknown {
  const url = URL.createObjectURL(new Blob([`self.__module = ${expression}`], { type: 'text/javascript' }))
  urls.set(url, name)
  importScripts(url)
  const g = self as unknown as { __module?: unknown }
  const module = g.__module
  delete g.__module
  return module
}
function stackNames(stack: string): string {
  let s = stack
  for (const [url, name] of urls) s = s.replaceAll(url, name)
  return s
}

scope.onmessage = (first: MessageEvent) => {
  scope.onmessage = null
  const port = first.ports[0]!
  const post = (m: SandboxResponse) => port.postMessage(m)
  port.onmessage = (e: MessageEvent) => {
    post({ type: 'started' }) // 시간 제한은 여기서부터 잰다
    execute(e.data as SandboxRequest, {
      output: (stream, chunk) => post({ type: 'output', stream, chunk }),
      test: (r) => post({ type: 'test', ...r }),
      truncated: () => post({ type: 'truncated' }),
      evaluate,
      stackNames,
      onStray: (report) => {
        scope.addEventListener('unhandledrejection', (ev) => (ev.preventDefault(), report(ev.reason)))
        scope.addEventListener('error', (ev) => (ev.preventDefault(), report(ev.error ?? ev.message)))
      },
    }).then(
      (exitCode) => post({ type: 'done', exitCode }),
      (err: unknown) => post({ type: 'error', detail: errorMessage(err) }),
    )
  }
}
