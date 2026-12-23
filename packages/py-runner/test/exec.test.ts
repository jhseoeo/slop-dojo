import { host } from './host.ts'

const run = (main: string) => host('run', { 'main.py': main })
const tests = (body: string, main = '', op = 'test') => host(op, { 'main.py': main, 'test_main.py': body })

describe('run', () => {
  test.concurrent('runs main.py as a script, with its neighbors', async () => {
    const r = await host('run', {
      'main.py': 'import sys\n\nfrom shop import PRICE\n\nif __name__ == "__main__":\n    print(PRICE, "가")\n    print("b", file=sys.stderr)\n    sys.exit("stopped")\n',
      'shop.py': 'PRICE = 3\n',
    })
    expect(r).toMatchObject({ exitCode: 1, stdout: '3 가\n', stderr: 'b\nstopped\n', diagnostics: [] })
  })

  test.concurrent('asyncio runs tasks at the same time and in order of their timers', async () => {
    const r = await run(
      'import asyncio\n\n\nasync def f(wait: float) -> float:\n    print("start", wait)\n    await asyncio.sleep(wait)\n    print("end", wait)\n    return wait\n\n\nasync def main() -> None:\n    print(await asyncio.gather(f(0.3), f(0.01)))\n\n\nasyncio.run(main())\n',
    )
    // 함께 돌았는지는 걸린 시간이 아니라 순서로 본다: 하나도 끝나기 전에 둘 다 시작했다.
    expect(r).toMatchObject({ exitCode: 0, stdout: 'start 0.3\nstart 0.01\nend 0.01\nend 0.3\n[0.3, 0.01]\n', stderr: '' })
  })

  test.concurrent('waiting for nothing ends instead of hanging', async () => {
    const r = await run('import asyncio\n\n\nasync def main() -> None:\n    await asyncio.Event().wait()\n\n\nasyncio.run(main())\n')
    expect(r.exitCode).toBe(1)
    expect(r.stderr).toContain('RuntimeError: this never finishes')
  })

  test.concurrent('a coroutine nobody awaited is told of', async () => {
    const r = await run('async def send() -> None:\n    print("sent")\n\n\nlater = [send()]\nlater.clear()\n')
    expect(r).toMatchObject({ exitCode: 0, stdout: '' })
    expect(r.stderr).toMatch(/^main\.py:6: RuntimeWarning: coroutine 'send' was never awaited\n/)
  })

  test.concurrent('a traceback shows the learner’s files and the cause', async () => {
    const r = await host('run', { 'main.py': 'from shop import pay\n\npay("x")\n', 'shop.py': 'def pay(text: str) -> None:\n    try:\n        int(text)\n    except ValueError as e:\n        raise TypeError("not a price") from e\n' })
    expect(r.exitCode).toBe(1)
    expect(r.stderr.split('\n').filter((l) => /^(\w|\s+File)/.test(l))).toEqual([
      'Traceback (most recent call last):',
      '  File "shop.py", line 3, in pay',
      "ValueError: invalid literal for int() with base 10: 'x'",
      'The above exception was the direct cause of the following exception:',
      'Traceback (most recent call last):',
      '  File "main.py", line 3, in <module>',
      '  File "shop.py", line 5, in pay',
      'TypeError: not a price',
    ])
  })

  test.concurrent('stops at the output limit without breaking a letter', async () => {
    const r = await run('while True:\n    print("가" * 100)\n')
    expect(r).toMatchObject({ truncated: true, exitCode: -1 })
    const bytes = new TextEncoder().encode(r.stdout).length
    expect(bytes).toBeGreaterThan(65500)
    expect(bytes).toBeLessThanOrEqual(65536)
    expect(r.stdout).not.toContain('\uFFFD')
  })

  test.concurrent('syntax errors come before anything runs', async () => {
    const r = await host('run', { 'main.py': 'print("ran")\n', 'shop.py': 'x = 1\ndef f(:\n' })
    expect(r).toMatchObject({ stdout: '', diagnostics: [{ file: 'shop.py', line: 2, column: 7, message: 'SyntaxError: invalid syntax' }] })
  })

  test.concurrent('the order of a set is the same every time', async () => {
    const code = 'print(list({"seoul", "busan", "daegu", "jeju", "ulsan"}))\n'
    const [a, b] = await Promise.all([run(code), run(code)])
    expect(a.stdout).toBe(b.stdout)
  })
})

describe('test', () => {
  test.concurrent('fixtures, raises and printed output work as in pytest', async () => {
    const r = await tests(
      'from pathlib import Path\n\nimport pytest\n\nfrom main import save\n\n\ndef test_saves(tmp_path: Path) -> None:\n    save(tmp_path / "a.txt")\n    assert (tmp_path / "a.txt").read_text() == "x"\n\n\ndef test_raises() -> None:\n    with pytest.raises(FileNotFoundError):\n        save(Path("no/a.txt"))\n\n\ndef test_prints(capsys: pytest.CaptureFixture[str]) -> None:\n    print("hi")\n    assert capsys.readouterr().out == "hi\\n"\n\n\ndef test_fails() -> None:\n    print("got")\n    assert [1, 2] == [1, 3]\n',
      'from pathlib import Path\n\n\ndef save(path: Path) -> None:\n    path.write_text("x")\n',
    )
    expect(r.tests.map((t) => [t.name, t.passed])).toEqual([['test_saves', true], ['test_raises', true], ['test_prints', true], ['test_fails', false]])
    expect(r.names).toEqual(r.tests.map((t) => t.name))
    expect(r.exitCode).toBe(1)
    expect(r.tests[3]!.output).toBe('got\ntest_main.py:25: in test_fails\n    assert [1, 2] == [1, 3]\nE   assert [1, 2] == [1, 3]\nE     \nE     At index 1 diff: 2 != 3')
  })

  test.concurrent('a file that breaks before its tests still tells which tests it had', async () => {
    const r = await tests('from main import f\n\n\ndef test_a() -> None:\n    assert f\n', 'raise ValueError("setup")\n')
    expect(r).toMatchObject({ names: ['test_a'], tests: [], exitCode: 1 })
    expect(r.stderr).toContain('ValueError: setup')
  })

  // 브라우저에서는 pytest처럼 알려 주기만 하고, fixed/를 보는 검증에서는 실패다.
  test.concurrent('a coroutine nobody awaited is a note, and a failure when strict', async () => {
    const [body, main] = ['from main import send\n\n\ndef test_a() -> None:\n    later = [send()]\n    assert later\n', 'async def send() -> None: ...\n']
    const [plain, strict] = await Promise.all([tests(body, main), tests(body, main, 'strict')])
    const output = "RuntimeWarning: coroutine 'send' was never awaited"
    expect(plain).toMatchObject({ exitCode: 0, tests: [{ passed: true, output }] })
    expect(strict).toMatchObject({ exitCode: 1, tests: [{ passed: false, output }] })
  })
})
