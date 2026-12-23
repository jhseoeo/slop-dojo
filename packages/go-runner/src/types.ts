import type { Diagnostic } from '@prolang/runner'

export type * from '@prolang/runner'

export type BuildOutcome =
  | { ok: true; wasm: Uint8Array }
  | { ok: false; diagnostics: Diagnostic[]; raw: string }

export type ToolchainArtifacts = {
  goVersion: string
  compile: WebAssembly.Module
  link: WebAssembly.Module
  std: Map<string, Uint8Array>      // "fmt.a", "encoding/json.a" 같은 상대 경로 → 내용
  importcfg: string
  packages: string[]                // manifest.packages: import 가능한 패키지 전체(의존성 포함)
}
