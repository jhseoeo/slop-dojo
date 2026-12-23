// 학습 코드가 도는 격리된 자리. 실행마다 iframe을 새로 만들고 다 쓰면 지운다.
//
// - sandbox="allow-scripts"만 준다. allow-same-origin이 없어서 출처가 사이트와 다르다:
//   쿠키, localStorage, IndexedDB, 부모 문서에 닿지 못한다.
// - CSP가 네트워크를 막는다. 안에서 만든 blob 워커도 이 CSP를 물려받는다.
// - 코드는 iframe이 아니라 그 안의 워커에서 돈다. 끝없이 돌아도 화면이 멈추지 않고, iframe을 지우면 워커도 없어진다.
//
// 사이트의 워커에서 바로 돌리면 안 된다. 사이트와 출처가 같아서 fetch에 로그인 쿠키가 실린다.
const CSP = "default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:"

const BOOT = `
addEventListener('message', (e) => {
  const worker = new Worker(URL.createObjectURL(new Blob([e.data], { type: 'text/javascript' })))
  worker.onerror = (err) => { err.preventDefault(); e.ports[1].postMessage(err.message || 'worker failed') }
  worker.postMessage(null, [e.ports[0]])
}, { once: true })`

export type Sandbox = { port: MessagePort; remove(): void }

// onFail: 워커를 띄우지 못했다. 학습 코드의 에러는 여기로 오지 않는다 (sandbox.worker.ts가 받는다).
export function openSandbox(code: string, onFail: (detail: string) => void): Sandbox {
  const frame = document.createElement('iframe')
  frame.setAttribute('sandbox', 'allow-scripts')
  frame.setAttribute('aria-hidden', 'true')
  frame.tabIndex = -1
  frame.style.display = 'none'
  frame.srcdoc = `<!doctype html><meta http-equiv="Content-Security-Policy" content="${CSP}"><script>${BOOT}</script>`
  const main = new MessageChannel()
  const failed = new MessageChannel()
  failed.port1.onmessage = (e: MessageEvent) => onFail(String(e.data))
  // 받을 창의 출처가 "null"이라 '*' 말고는 가리킬 수 없다. 보내는 것은 우리 실행 코드와 port뿐이다.
  frame.onload = () => frame.contentWindow?.postMessage(code, '*', [main.port2, failed.port2])
  document.body.append(frame)
  return {
    port: main.port1,
    remove() {
      frame.remove()
      main.port1.close()
      failed.port1.close()
    },
  }
}
