import { PyRunner } from '../src/index.ts'

const runner = new PyRunner({ artifactsBaseUrl: '/artifacts/py314.0.8/' })
globalThis.runner = runner
const $ = (id: string) => document.getElementById(id)!

$('run').addEventListener('click', async () => {
  const t0 = performance.now()
  const r = await runner.run([{ name: 'main.py', content: ($('src') as HTMLTextAreaElement).value }])
  $('time').textContent = `${(performance.now() - t0).toFixed(0)}ms`
  $('out').textContent = JSON.stringify(r, null, 2)
})
$('cancel').addEventListener('click', () => runner.cancel())
