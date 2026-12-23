import { execFile } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'
import { host } from './host.ts'

const dir = fileURLToPath(new URL('./fixtures/parity/', import.meta.url))
const run = (cmd: string, args: string[], cwd = dir) =>
  new Promise<string>((done) => execFile(process.execPath, [cmd, ...args], { cwd }, (_e, stdout) => done(stdout)))

test('each test passes or fails as it does in vitest itself', async () => {
  const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url))
  const out = mkdtempSync(join(tmpdir(), 'parity-'))
  const [, ours] = await Promise.all([
    run(vitest, ['run', '--root', dir, '--config', fileURLToPath(new URL('./fixtures/parity.config.ts', import.meta.url)), '--reporter=json', `--outputFile=${join(out, 'report.json')}`]),
    host('test', { 'main.ts': readFileSync(dir + 'main.ts', 'utf8'), 'parity.test.ts': readFileSync(dir + 'parity.test.ts', 'utf8') }),
  ])
  const report = JSON.parse(readFileSync(join(out, 'report.json'), 'utf8')) as { testResults: { assertionResults: { ancestorTitles: string[]; title: string; status: string }[] }[] }
  rmSync(out, { recursive: true })
  const expected = report.testResults[0]!.assertionResults.map((t) => [[...t.ancestorTitles, t.title].join(' > '), t.status === 'passed'])
  expect(ours.diagnostics).toEqual([])
  expect(ours.tests.map((t) => [t.name, t.passed])).toEqual(expected)
  expect(ours.names).toEqual(ours.tests.map((t) => t.name))
  expect(expected.some(([, ok]) => ok) && expected.some(([, ok]) => !ok)).toBe(true)
})

// Promise의 상태는 JS로 볼 수 없어 늘 <pending>으로 찍힌다. 그것만 빼고 화면에 찍히는 모양이 Node와 같아야 문제에 적은 출력(stdout)이 터미널에서 본 것과 같다.
test('console.log prints what Node prints', async () => {
  const main = `
class Point { CTOR }
console.log("%s has %d", "cart", 3, { a: 1 });
console.log({ a: 1, b: undefined, c: null, d: [1, 2, 3, 4], e: "x", f: () => 1 });
console.log([1.5, -0, NaN, 10n, true], new Map([["k", { v: [1] }]]), new Set(["a"]));
console.log(new Point(1, 2), { deep: { deep: { deep: { deep: 1 } } } }, Symbol("s"), new Date(0));
console.log(Array.from({ length: 120 }, (_, i) => i), "a".repeat(5), [ "it's", 'say "hi"' ]);
console.log([undefined, null], Object.create(null), "");
`
  const typed = main.replace('CTOR', 'x: number; y: number; constructor(x: number, y: number) { this.x = x; this.y = y; }')
  const plain = main.replace('CTOR', 'constructor(x, y) { this.x = x; this.y = y; }')
  const ours = await host('run', { 'main.ts': typed })
  expect(ours.diagnostics).toEqual([])
  expect(ours.stdout).toBe(await run('-e', [plain]))
})
