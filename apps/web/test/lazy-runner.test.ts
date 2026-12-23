import type { LanguageRunner } from '@prolang/runner'
import { expect, test, vi } from 'vitest'
import { lazyRunner } from '@/runner/lazy'

const done = { kind: 'cancelled' } as const
function setup() {
  const inner = { language: 'python', prepare: vi.fn(async () => undefined), run: vi.fn(async () => done), test: vi.fn(async () => done), cancel: vi.fn(), dispose: vi.fn() }
  let arrive!: () => void
  const load = vi.fn(() => new Promise<LanguageRunner>((resolve) => (arrive = () => resolve(inner))))
  return { inner, load, arrive: () => arrive(), runner: lazyRunner('python', load) }
}

test('the runner is fetched once, on first use', async () => {
  const { inner, load, arrive, runner } = setup()
  expect(load).not.toHaveBeenCalled()
  const both = [runner.prepare(), runner.run([])]
  arrive()
  await Promise.all(both)
  expect(load).toHaveBeenCalledTimes(1)
  expect([inner.prepare.mock.calls.length, inner.run.mock.calls.length]).toEqual([1, 1])
})

test('a run cancelled or replaced while the runner is on its way never starts', async () => {
  const { inner, arrive, runner } = setup()
  const first = runner.run([])
  const second = runner.run([])
  runner.cancel()
  arrive()
  expect([await first, await second]).toEqual([{ kind: 'cancelled' }, { kind: 'cancelled' }])
  expect(inner.run).not.toHaveBeenCalled()
})

test('a runner that arrives after dispose is disposed too', async () => {
  const { inner, arrive, runner } = setup()
  const run = runner.run([])
  runner.dispose()
  arrive()
  await expect(run).rejects.toMatchObject({ code: 'E_DISPOSED' })
  expect(inner.dispose).toHaveBeenCalledOnce()
})

test('a failed fetch has a code and can be tried again', async () => {
  const load = vi.fn(() => Promise.reject(new Error('offline')))
  const runner = lazyRunner('python', load)
  await expect(runner.prepare()).rejects.toMatchObject({ code: 'E_FETCH' })
  await expect(runner.prepare()).rejects.toMatchObject({ code: 'E_FETCH' })
  expect(load).toHaveBeenCalledTimes(2)
})
