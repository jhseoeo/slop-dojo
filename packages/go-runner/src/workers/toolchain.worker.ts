// 툴체인 워커: 오래 산다. 산출물을 직접 받아(Cache Storage 우선) GoToolchain으로 빌드한다.
// 메인 스레드는 산출물 바이트를 들고 있지 않는다.
import { loadArtifacts } from '../artifacts'
import { GoToolchain } from '../toolchain'
import { toWireError } from '@prolang/runner'
import type { ToolchainRequest, ToolchainResponse, WorkerScope } from './protocol'

const scope = self as unknown as WorkerScope
const post = (m: ToolchainResponse, transfer: Transferable[] = []) => scope.postMessage(m, transfer)

let toolchain: Promise<GoToolchain> | undefined

scope.onmessage = (e: MessageEvent) => {
  const msg = e.data as ToolchainRequest
  if (msg.type === 'init') {
    if (!toolchain) {
      toolchain = loadArtifacts(msg.baseUrl, (p) => post({ type: 'progress', p })).then((a) => new GoToolchain(a))
      toolchain.then(
        () => post({ type: 'ready' }),
        (err: unknown) => {
          toolchain = undefined
          post({ type: 'init-error', ...toWireError(err, 'E_PREPARE_FAILED') })
        },
      )
    }
    return
  }
  void build(msg)
}

async function build(msg: Exclude<ToolchainRequest, { type: 'init' }>): Promise<void> {
  try {
    if (!toolchain) throw new Error('E_NOT_PREPARED')
    const tc = await toolchain
    const outcome = msg.type === 'build' ? await tc.build(msg.files) : await tc.buildTests(msg.files, msg.testFiles)
    post({ type: 'built', id: msg.id, outcome }, outcome.ok ? [outcome.wasm.buffer as ArrayBuffer] : [])
  } catch (err) {
    post({ type: 'build-error', id: msg.id, ...toWireError(err, 'E_BUILD_FAILED') })
  }
}
