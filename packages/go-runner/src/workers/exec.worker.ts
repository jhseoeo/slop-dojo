// 실행 워커: 실행마다 새로 만들고, 시간 초과나 취소 때 메인 스레드가 terminate()한다.
import { runWasi } from '../wasi'
import { toWireError } from '@prolang/runner'
import type { ExecRequest, ExecResponse, WorkerScope } from './protocol'

const scope = self as unknown as WorkerScope
const post = (m: ExecResponse) => scope.postMessage(m)

scope.onmessage = async (e: MessageEvent) => {
  const { wasm, args, maxOutputBytes } = e.data as ExecRequest
  let module: WebAssembly.Module
  try {
    module = await WebAssembly.compile(wasm as BufferSource)
  } catch (err) {
    post({ type: 'error', ...toWireError(err, 'E_EXEC_COMPILE') })
    return
  }
  try {
    post({ type: 'started' }) // 시간 제한은 여기서부터 잰다 (모듈 컴파일 제외)
    const result = await runWasi({
      module,
      args,
      maxOutputBytes,
      onOutput: (stream, chunk) => post({ type: 'output', stream, chunk }),
    })
    post({ type: 'done', result })
  } catch (err) {
    post({ type: 'error', ...toWireError(err, 'E_EXEC_FAILED') })
  }
}
