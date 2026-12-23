// node_modules의 typescript에서 타입 검사에 쓸 .d.ts를 읽는다. 브라우저용 묶음(scripts/build.ts)도 이걸로 만든다.
import { readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LIB_FILES, type Libs } from '../src/compile.ts'

export const ENV_DIR = fileURLToPath(new URL('../src/env/', import.meta.url))
const TS_DIR = dirname(fileURLToPath(import.meta.resolve('typescript')))

export function readLibs(): Libs {
  const libs: Libs = {}
  const add = (name: string) => {
    if (name in libs) return
    libs[name] = readFileSync(join(name.startsWith('lib.') ? TS_DIR : ENV_DIR, name), 'utf8')
    for (const [, ref] of libs[name].matchAll(/^\/\/\/ <reference lib="([^"]+)" \/>/gm)) add(`lib.${ref}.d.ts`)
  }
  LIB_FILES.forEach(add)
  return libs
}
