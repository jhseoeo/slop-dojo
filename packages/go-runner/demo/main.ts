import { GoRunner } from '../src/index'

const runner = new GoRunner({ artifactsBaseUrl: '/artifacts/go1.27.4/' })
globalThis.runner = runner

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const progress = $('progress')
const out = $('out')
const time = $('time')
const src = $<HTMLTextAreaElement>('src')

$('prepare').addEventListener('click', async () => {
  const t0 = performance.now()
  await runner.prepare((p) => {
    progress.textContent = ` ${p.phase} ${(p.loadedBytes / 1e6).toFixed(1)} / ${(p.totalBytes / 1e6).toFixed(1)} MB`
  })
  progress.textContent += ` (${((performance.now() - t0) / 1000).toFixed(2)}s)`
})

$('run').addEventListener('click', async () => {
  const t0 = performance.now()
  out.textContent = ''
  const r = await runner.run([{ name: 'main.go', content: src.value }])
  time.textContent = ` ${((performance.now() - t0) / 1000).toFixed(2)}s`
  out.textContent = JSON.stringify(r, null, 2)
})

$('cancel').addEventListener('click', () => runner.cancel())
