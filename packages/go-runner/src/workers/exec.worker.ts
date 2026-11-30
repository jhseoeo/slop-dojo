// 실행 워커: 실행마다 새로 만들고, 시간 초과나 취소 때 메인 스레드가 terminate()한다.
import { runWasi } from '../wasi'
import { errorMessage, type ExecRequest, type ExecResponse, type WorkerScope } from './protocol'

const scope = self as unknown as WorkerScope
const post = (m: ExecResponse) => scope.postMessage(m)

scope.onmessage = async (e: MessageEvent) => {
  const { wasm, args, maxOutputBytes } = e.data as ExecRequest
  try {
    const module = await WebAssembly.compile(wasm as BufferSource)
    post({ type: 'started' }) // 시간 제한은 여기서부터 잰다 (모듈 컴파일 제외)
    const result = await runWasi({
      module,
      args,
      maxOutputBytes,
      onOutput: (stream, chunk) => post({ type: 'output', stream, chunk }),
    })
    post({ type: 'done', result })
  } catch (err) {
    post({ type: 'error', error: errorMessage(err) })
  }
}
