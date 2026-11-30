import {
  ConsoleStdout,
  File,
  OpenFile,
  PreopenDirectory,
  WASI,
  type Inode,
} from '@bjorn3/browser_wasi_shim'
import type { ExecResult } from './types'

export type WasiRunInput = {
  module: WebAssembly.Module
  args: string[] // argv[0] 제외
  env?: string[] // "K=V"
  dirs?: Record<string, Map<string, Inode>> // 마운트 경로 → 트리
  maxOutputBytes?: number // 기본 65536
  onOutput?: (stream: 'stdout' | 'stderr', chunk: string) => void
}

const DEFAULT_MAX_OUTPUT_BYTES = 65536

class OutputLimitExceeded extends Error {
  constructor() {
    super('output limit exceeded')
  }
}

export async function runWasi(input: WasiRunInput): Promise<ExecResult> {
  const max = input.maxOutputBytes ?? DEFAULT_MAX_OUTPUT_BYTES
  let total = 0
  let truncated = false
  const out = { stdout: '', stderr: '' }
  const decoders = {
    stdout: new TextDecoder('utf-8'),
    stderr: new TextDecoder('utf-8'),
  }

  const emit = (stream: 'stdout' | 'stderr', text: string) => {
    if (text === '') return
    out[stream] += text
    input.onOutput?.(stream, text)
  }

  class CappedOut extends ConsoleStdout {
    constructor(private readonly stream: 'stdout' | 'stderr') {
      super(() => {})
    }
    fd_write(data: Uint8Array): { ret: number; nwritten: number } {
      const room = max - total
      const keep = Math.min(data.byteLength, Math.max(room, 0))
      if (keep > 0) {
        total += keep
        emit(this.stream, decoders[this.stream].decode(data.subarray(0, keep), { stream: true }))
      }
      if (keep < data.byteLength) {
        truncated = true
        throw new OutputLimitExceeded()
      }
      return { ret: 0, nwritten: data.byteLength }
    }
  }

  const fds = [
    new OpenFile(new File(new Uint8Array(0))),
    new CappedOut('stdout'),
    new CappedOut('stderr'),
    ...Object.entries(input.dirs ?? {}).map(([path, tree]) => new PreopenDirectory(path, tree)),
  ]
  const wasi = new WASI(['prog', ...input.args], input.env ?? [], fds)

  let exitCode = -1
  let trap: string | null = null
  const t0 = performance.now()
  try {
    const instance = await WebAssembly.instantiate(input.module, {
      wasi_snapshot_preview1: wasi.wasiImport,
    })
    exitCode = wasi.start(instance as { exports: { memory: WebAssembly.Memory; _start: () => unknown } })
  } catch (e) {
    if (!(e instanceof OutputLimitExceeded)) {
      trap = e instanceof Error ? e.message : String(e)
    }
    exitCode = -1
  }
  const durationMs = performance.now() - t0

  if (!truncated) {
    emit('stdout', decoders.stdout.decode())
    emit('stderr', decoders.stderr.decode())
  }
  if (trap !== null) {
    emit('stderr', (out.stderr === '' || out.stderr.endsWith('\n') ? '' : '\n') + trap + '\n')
  }

  return { exitCode, stdout: out.stdout, stderr: out.stderr, truncated, timedOut: false, durationMs }
}
