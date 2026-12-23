import ts from 'typescript'
import { readLibs } from '../host/libs.ts'
import { TsCompiler } from '../src/compile.ts'

const compiler = new TsCompiler(ts, readLibs())
const file = (content: string, name = 'main.ts') => ({ name, content })

test('checks across files and reports the place', () => {
  const lib = file('export function total(prices: number[]): number { return prices.length; }', 'total.ts')
  expect(compiler.check([lib, file('import { total } from "./total";\nconsole.log(total([1]));')])).toEqual([])
  expect(compiler.check([lib, file('import { total } from "./total";\nconsole.log(total("1"));')])).toEqual([
    { file: 'main.ts', line: 2, column: 19, message: "error TS2345: Argument of type 'string' is not assignable to parameter of type 'number[]'." },
  ])
})

test('strict is on: null and undefined, implicit any, unknown in catch', () => {
  const codes = compiler
    .check([file('export function f(a: string | null, b) {\n  try { return a.length; } catch (e) { return e.message; }\n}')])
    .map((d) => d.message.slice(6, 12))
  expect(codes).toEqual(['TS7006', 'TS1804', 'TS1804'])
})

test('test names are read from the text', () => {
  const names = compiler.testNames([
    file(
      `test("a", () => {}); it('b', () => {});
describe("group", () => { test("c", () => {}); describe("inner", () => { test("d", () => {}); }); });
for (const n of [1, 2]) test("loop", () => {});
test(\`n \${1}\`, () => {});
test("a", () => {});`,
      'a.test.ts',
    ),
  ])
  expect(names).toEqual({ names: ['a', 'b', 'group > c', 'group > inner > d'], unsupported: ['test("loop")', 'test(`n ${1}`)', 'a'] })
})

test('imports lists every module, dynamic ones too', () => {
  expect(compiler.imports(file('import fs from "node:fs"; import type { A } from "./a"; export * from "./b"; await import("./c");'))).toEqual(['node:fs', './a', './b', './c'])
})

test('emitted lines point back at the source', () => {
  const [m] = compiler.emit([file('interface A {\n  x: number;\n}\n\nexport const a: A = { x: 1 };')])
  const at = m!.js.split('\n').findIndex((l) => l.includes('exports.a = { x: 1 }'))
  expect(m!.lines[at]).toBe(5)
})
