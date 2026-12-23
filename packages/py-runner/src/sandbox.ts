// 학습 코드가 도는 격리된 자리. ts-runner의 것과 같은 방식으로 막는다.
//
// - sandbox="allow-scripts"만 준다. allow-same-origin이 없어서 출처가 사이트와 다르다:
//   쿠키, localStorage, IndexedDB, 부모 문서에 닿지 못한다.
// - CSP가 네트워크를 막는다. 안에서 만든 blob 워커도 이 CSP를 물려받는다. 그래서 Python 파일은 페이지가 받아서 넘긴다.
// - 코드는 iframe이 아니라 그 안의 워커에서 돈다. 실행마다 워커를 새로 만들고 다 쓰면 없앤다.
//
// ts-runner는 실행마다 iframe을 새로 만들지만 여기서는 하나를 계속 쓴다. 컴파일한 wasm은 출처가 다른 창으로 보낼 수 없어서,
// iframe을 새로 만들면 Python을 처음부터 다시 띄워야 한다. iframe에서는 아래의 우리 코드만 돌고 학습 코드는 돌지 않는다.
import type { FrameRequest, FrameResponse } from './protocol.ts'

const CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"

const BOOT = `
addEventListener('message', (first) => {
  const port = first.ports[0]
  let url, prepared, running
  const fail = (detail) => port.postMessage({ type: 'failed', detail })
  const spawn = () => {
    const worker = new Worker(url)
    worker.onerror = (e) => { e.preventDefault(); fail(e.message || 'worker failed') }
    return worker
  }
  port.onmessage = (e) => {
    if (e.data.type === 'init') {
      const { 'python.js': js, 'pyodide.asm.wasm': wasm, ...files } = e.data.files
      url = URL.createObjectURL(new Blob([js], { type: 'text/javascript' }))
      const worker = spawn()
      worker.onmessage = (m) => {
        worker.terminate()
        if (m.data.type === 'failed') return fail(m.data.detail)
        prepared = { ...m.data, files, type: 'start' }
        port.postMessage({ type: 'ready' })
      }
      worker.postMessage({ type: 'prepare', wasm, files }, [wasm.buffer])
      return
    }
    running?.terminate()
    running = undefined
    if (e.data.type === 'start') {
      running = spawn()
      running.postMessage(prepared, [e.ports[0]])
    }
  }
}, { once: true })`

export type Sandbox = { send(m: FrameRequest, transfer?: Transferable[]): void; remove(): void }

export function openSandbox(onMessage: (m: FrameResponse) => void): Sandbox {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.display = 'none'
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${CSP}"><script>${BOOT}</script>`
  const { port1, port2 } = new MessageChannel()
  port1.onmessage = (e: MessageEvent) => onMessage(e.data as FrameResponse)
  // 받을 창의 출처가 "null"이라 '*' 말고는 가리킬 수 없다. 보내는 것은 port뿐이다.
  frame.onload = () => frame.contentWindow?.postMessage(null, '*', [port2])
  document.body.append(frame)
  return {
    send: (m, transfer = []) => port1.postMessage(m, transfer),
    remove() {
      frame.remove()
      port1.close()
    },
  }
}
