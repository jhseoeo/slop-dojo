// 검증기가 쓰는 도구: 이름과 import 읽기, pyright, ruff.
import type { SourceReport } from '../host/cli.ts'
import type { TestNames } from '../src/python.ts'
import { host } from './host.ts'

type Diagnostics = { diagnostics: { file: string; line: number; message: string }[] }
const lint = (code: string) => host<{ messages: string[] }>('lint', { 'main.py': code }).then((r) => r.messages.map((m) => m.split(' ')[1]))

test.concurrent('reads imports, format and names that hide a standard module', async () => {
  const r = await host<SourceReport>('source', {
    'main.py': 'from collections.abc import Iterable\nimport os.path\nfrom . import shop\nx = {  "a": 1}\n',
    'queue.py': 'x = 1\n',
    'shop.py': 'def f(:\n',
  })
  expect(r['main.py']).toEqual({ formatted: false, imports: ['.', 'collections.abc', 'os.path'] })
  expect(r['queue.py']).toMatchObject({ error: 'the file has the name of a standard module' })
  expect(r['shop.py']).toMatchObject({ formatted: false, error: 'line 1: SyntaxError: invalid syntax' })
})

test.concurrent('counts tests that are written out, and refuses the rest', async () => {
  const r = await host<TestNames>('names', {
    'test_a.py':
      'import pytest\n\n\ndef test_a(): ...\n\n\n@pytest.mark.parametrize("n", [1, 2])\ndef test_many(n): ...\n\n\nclass TestIn:\n    def test_in(self): ...\n\n\nif True:\n\n    def test_if(): ...\n\n\nasync def test_async(): ...\n\n\ndef make():\n    def test_inner(): ...\n',
    'test_b.py': 'def test_a(): ...\n',
  })
  expect(r).toEqual({ names: ['test_a'], unsupported: ['test_many', 'test_in', 'test_if', 'test_async', 'test_a'] })
})

test.concurrent('pyright checks strictly and knows pytest', async () => {
  const r = await host<Diagnostics>('check', {
    'main.py': 'def price(text: str) -> int:\n    return text\n\n\ndef names(rows) -> list[str]:\n    return [str(r) for r in rows]\n',
    'test_main.py': 'import pytest\n\nfrom main import price\n\n\ndef test_price() -> None:\n    with pytest.raises(ValueError, match="x"):\n        price(1)\n    assert price("1") == pytest.approx(1)\n',
  })
  const found = r.diagnostics.map((d) => `${d.file}:${d.line} ${/\((\w+)\)$/.exec(d.message)?.[1]}`)
  expect(new Set(found)).toEqual(
    new Set(['main.py:2 reportReturnType', 'main.py:5 reportUnknownParameterType', 'main.py:5 reportMissingParameterType', 'main.py:6 reportUnknownVariableType', 'main.py:6 reportUnknownArgumentType', 'test_main.py:8 reportArgumentType']),
  )
})

// 이름난 실수는 여기서 걸린다. 그래서 문제로 내지 않는다 (설계 2026-12-24 3장).
test.concurrent('ruff catches the well-known mistakes', async () => {
  const cases: [string, string][] = [
    ['mutable-parameter-default', 'def f(x: list[int] = []) -> list[int]:\n    return x\n'],
    ['function-call-in-parameter-default', 'from datetime import UTC, datetime\n\n\ndef f(at: datetime = datetime.now(tz=UTC)) -> datetime:\n    return at\n'],
    ['function-uses-loop-variable', 'from collections.abc import Callable\n\n\ndef f() -> list[Callable[[], int]]:\n    out: list[Callable[[], int]] = []\n    for i in range(3):\n        out.append(lambda: i)\n    return out\n'],
    ['mutable-class-default', 'class Cart:\n    items: list[str] = []\n'],
    ['asyncio-dangling-task', 'import asyncio\n\n\nasync def f() -> None:\n    asyncio.create_task(asyncio.sleep(1))\n'],
    ['loop-iterator-mutation', 'def f(xs: list[int]) -> None:\n    for x in xs:\n        if x:\n            xs.remove(x)\n'],
  ]
  const found = await Promise.all(cases.map(([, code]) => lint(code)))
  cases.forEach(([rule], i) => expect(found[i]).toContain(rule))
  expect(await lint('"""A docstring is not asked for."""\n\nfrom main import price\n\nprint(price(3))\n')).toEqual([])
})
