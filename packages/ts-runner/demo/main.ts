import { TsRunner } from '../src/index.ts'

const runner = new TsRunner({ artifactsBaseUrl: '/artifacts/ts6.0.3/' })
globalThis.runner = runner
const $ = (id: string) => document.getElementById(id)!

$('run').addEventListener('click', async () => {
  const t0 = performance.now()
  const r = await runner.run([{ name: 'main.ts', content: ($('src') as HTMLTextAreaElement).value }])
  $('time').textContent = `${(performance.now() - t0).toFixed(0)}ms`
  $('out').textContent = JSON.stringify(r, null, 2)
})
$('cancel').addEventListener('click', () => runner.cancel())
