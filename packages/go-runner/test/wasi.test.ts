import { describe, expect, test } from 'vitest'
import { runWasi } from '../src/wasi'
import { fixture } from './helpers'

describe('runWasi', () => {
  test('runs hello', async () => {
    const r = await runWasi({ module: await fixture('hello'), args: [] })
    expect(r).toMatchObject({ exitCode: 0, stdout: 'hello\n', stderr: '', truncated: false, timedOut: false })
    expect(r.durationMs).toBeGreaterThanOrEqual(0)
  })
  test('surfaces non-zero exit codes', async () => {
    expect(await runWasi({ module: await fixture('exit3'), args: [] })).toMatchObject({ exitCode: 3, stderr: 'bye\n' })
    const p = await runWasi({ module: await fixture('panic'), args: [] })
    expect(p.exitCode).toBe(2)
    expect(p.stderr).toContain('panic: boom')
  })
  test('stops program when output cap is exceeded', async () => {
    const r = await runWasi({ module: await fixture('printforever'), args: [], maxOutputBytes: 1000 })
    expect(r.truncated).toBe(true)
    expect(r.exitCode).toBe(-1)
    expect(r.stdout.length).toBeLessThanOrEqual(1000)
    expect(r.stdout.length).toBeGreaterThan(900)
  })
  test('stdin reads EOF', async () => {
    expect((await runWasi({ module: await fixture('stdin'), args: [] })).stdout).toBe('0 <nil>\n')
  })
  test('passes args and streams output', async () => {
    const chunks: string[] = []
    const r = await runWasi({ module: await fixture('args'), args: ['-x', 'y'], onOutput: (_, c) => chunks.push(c) })
    expect(r.stdout).toBe('[-x y]\n')
    expect(chunks.join('')).toBe('[-x y]\n')
  })
})
