// 타입 검사와 변환. 브라우저 워커와 파이프라인 검증(host/cli.ts)이 같은 코드를 쓴다.
// TypeScript 모듈과 .d.ts 글은 부르는 쪽이 넘긴다: 브라우저는 내려받고 Node는 node_modules에서 읽는다.
import type { Diagnostic, SourceFile } from '@prolang/runner'
import type TS from 'typescript'

export type TypeScript = typeof TS
export type Libs = Record<string, string> // "lib.es2024.d.ts" 같은 파일 이름 → 내용

// lines[i]: 변환된 JS의 i번째 줄(0부터)이 나온 TypeScript 줄(1부터). 에러 위치를 되돌릴 때 쓴다.
export type Module = { name: string; js: string; lines: number[] }
export type TestNames = { names: string[]; unsupported: string[] }

const WORK = '/work/'
const LIB = '/lib/'
export const TEST_SUFFIX = '.test.ts'
const MAX_DIAGNOSTICS = 20

// 흔한 템플릿(Vite, Next.js)처럼 strict만 켠다. 파이프라인의 eslint가 읽는 tsconfig도 이 값이다 (host/lint.ts).
export const STRICT = { strict: true, isolatedModules: true, noEmit: true, skipLibCheck: true, types: [] as string[] }
export const LIB_FILES = ['lib.es2024.d.ts', 'globals.d.ts', 'vitest.d.ts'] // 첫 파일이 부르는 나머지 lib.*.d.ts는 readLibs가 모은다

export class TsCompiler {
  private readonly ts: TypeScript
  private readonly libs: Libs
  private readonly parsed = new Map<string, TS.SourceFile>() // lib은 바뀌지 않으니 한 번만 읽는다

  constructor(ts: TypeScript, libs: Libs) {
    this.ts = ts
    this.libs = libs
  }

  private options(): TS.CompilerOptions {
    const { ts } = this
    return {
      ...STRICT,
      target: ts.ScriptTarget.ES2024,
      module: ts.ModuleKind.ESNext,
      moduleResolution: ts.ModuleResolutionKind.Bundler,
      moduleDetection: ts.ModuleDetectionKind.Force,
      noLib: true, // lib은 rootNames로 직접 넣는다 (Libs에 필요한 파일이 다 있다)
    }
  }

  check(files: SourceFile[]): Diagnostic[] {
    const { ts } = this
    const work = new Map(files.map((f) => [WORK + f.name, f.content]))
    const text = (path: string) => work.get(path) ?? (path.startsWith(LIB) ? this.libs[path.slice(LIB.length)] : undefined)
    const host: TS.CompilerHost = {
      fileExists: (p) => text(p) !== undefined,
      readFile: text,
      getSourceFile: (p, target) => {
        const known = this.parsed.get(p)
        if (known) return known
        const content = text(p)
        if (content === undefined) return undefined
        const sf = ts.createSourceFile(p, content, target, true)
        if (p.startsWith(LIB)) this.parsed.set(p, sf)
        return sf
      },
      getDefaultLibFileName: () => LIB + LIB_FILES[0],
      getDefaultLibLocation: () => LIB.slice(0, -1),
      writeFile: () => undefined,
      getCurrentDirectory: () => '/',
      getCanonicalFileName: (p) => p,
      useCaseSensitiveFileNames: () => true,
      getNewLine: () => '\n',
    }
    const program = ts.createProgram({ rootNames: [...Object.keys(this.libs).map((f) => LIB + f), ...work.keys()], options: this.options(), host })
    return ts
      .getPreEmitDiagnostics(program)
      .slice(0, MAX_DIAGNOSTICS)
      .map((d) => {
        const at = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : { line: 0, character: 0 }
        return {
          file: d.file?.fileName.replace(WORK, '') ?? '',
          line: at.line + 1,
          column: at.character + 1,
          message: `error TS${d.code}: ${ts.flattenDiagnosticMessageText(d.messageText, '\n')}`,
        }
      })
  }

  // 모듈은 CommonJS로 바꿔 직접 잇는다 (src/exec.ts). 최상위 await는 모듈을 async 함수로 감싸서 돈다.
  emit(files: SourceFile[]): Module[] {
    const { ts } = this
    return files.map(({ name, content }) => {
      const r = ts.transpileModule(content, {
        fileName: name,
        compilerOptions: { target: ts.ScriptTarget.ES2024, module: ts.ModuleKind.CommonJS, sourceMap: true, isolatedModules: true },
      })
      const { mappings } = JSON.parse(r.sourceMapText!) as { mappings: string }
      return { name, js: r.outputText.replace(/^\/\/# sourceMappingURL=.*$/m, ''), lines: sourceLines(mappings) }
    })
  }

  // 실행하기 전에 글만 보고 테스트 이름을 센다. 파일이 중간에 멈춰 등록되지 않은 테스트를 실패로 셀 수 있다.
  // 이름을 글자로 적지 않았거나(반복문, 템플릿) 겹치면 셀 수 없으니 unsupported에 넣는다.
  testNames(files: SourceFile[]): TestNames {
    const { ts } = this
    const names: string[] = []
    const unsupported: string[] = []
    const calls = new Set(['test', 'it', 'describe'])
    const calleeOf = (n: TS.Node) => (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && calls.has(n.expression.text) ? n.expression.text : undefined)
    const visit = (statements: readonly TS.Statement[], prefix: string) => {
      for (const s of statements) {
        const call = ts.isExpressionStatement(s) && ts.isCallExpression(s.expression) ? s.expression : undefined
        const callee = call && calleeOf(call)
        if (!call || !callee) {
          findCalls(s)
          continue
        }
        const [title, body] = call.arguments
        if (!title || !ts.isStringLiteralLike(title)) {
          unsupported.push(`${callee}(${title?.getText() ?? ''})`)
          continue
        }
        const name = prefix + title.text
        if (callee !== 'describe') {
          ;(names.includes(name) ? unsupported : names).push(name)
        } else if (body && (ts.isArrowFunction(body) || ts.isFunctionExpression(body)) && ts.isBlock(body.body)) {
          visit(body.body.statements, `${name} > `)
        } else {
          unsupported.push(name)
        }
      }
    }
    // 최상위나 describe 바로 아래가 아닌 자리(반복문, 함수 안)의 test 호출
    const findCalls = (n: TS.Node) => {
      const callee = calleeOf(n)
      if (callee) unsupported.push(`${callee}(${(n as TS.CallExpression).arguments[0]?.getText() ?? ''})`)
      else ts.forEachChild(n, findCalls)
    }
    for (const f of files) visit(ts.createSourceFile(f.name, f.content, ts.ScriptTarget.ES2024, true).statements, '')
    return { names, unsupported }
  }

  // import하는 곳. 쓸 수 있는지는 부르는 쪽이 정한다.
  imports(file: SourceFile): string[] {
    return this.ts.preProcessFile(file.content, true, true).importedFiles.map((i) => i.fileName)
  }
}

const BASE64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'

// source map(VLQ)에서 줄마다 첫 조각의 원본 줄만 읽는다. 조각이 없는 줄은 앞줄을 따른다.
function sourceLines(mappings: string): number[] {
  let source = 0
  let last = 1
  return mappings.split(';').map((line) => {
    line.split(',').forEach((segment, i) => {
      const fields = decode(segment)
      if (fields.length < 4) return
      source += fields[2]!
      if (i === 0) last = source + 1
    })
    return last
  })
}

function decode(segment: string): number[] {
  const out: number[] = []
  let value = 0
  let shift = 0
  for (const c of segment) {
    const n = BASE64.indexOf(c)
    value |= (n & 31) << shift
    shift += 5
    if (n & 32) continue
    out.push(value & 1 ? -(value >> 1) : value >> 1)
    value = shift = 0
  }
  return out
}
