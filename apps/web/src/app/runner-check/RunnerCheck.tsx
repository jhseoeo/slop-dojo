'use client'

import { useState } from 'react'
import { useRunner } from '@/runner/RunnerProvider'

// 화면 문구 규칙의 예외: 개발용 페이지라 번역하지 않는다.
const HELLO = [{ name: 'main.go', content: 'package main\nimport "fmt"\nfunc main(){ fmt.Println("hi") }\n' }]
const ADD = [{ name: 'solution.go', content: 'package main\nfunc Add(a, b int) int { return a + b }\n' }]
const ADD_TEST = [
  {
    name: 'add_test.go',
    content: 'package main\nimport "testing"\nfunc TestAdd(t *testing.T){ if Add(1,2)!=3 { t.Fatal("bad") } }\n',
  },
]

export function RunnerCheck() {
  const { runner, prepareState, prepare } = useRunner()
  const [result, setResult] = useState('')
  const show = (p: Promise<unknown>) =>
    p.then(
      (r) => setResult(JSON.stringify(r, null, 2)),
      (e: unknown) => setResult(`error: ${String((e as Error)?.message ?? e)}`),
    )
  return (
    <main>
      <p data-testid="prepare">{prepareState.status}</p>
      <button id="run" onClick={() => (prepare(), show(runner.run(HELLO)))}>run</button>
      <button id="test" onClick={() => (prepare(), show(runner.test(ADD, ADD_TEST)))}>test</button>
      <pre data-testid="result">{result}</pre>
    </main>
  )
}
