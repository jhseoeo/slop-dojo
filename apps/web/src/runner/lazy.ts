// 실행기 코드를 처음 쓸 때 받는다. 다른 언어를 공부하는 사람은 그 코드를 받지 않는다.
import { codedError, errorMessage, type LanguageRunner } from '@prolang/runner'

export function lazyRunner(language: string, load: () => Promise<LanguageRunner>): LanguageRunner {
  let loading: Promise<LanguageRunner> | undefined
  let calls = 0 // run, test, cancel, dispose를 부른 횟수. 받는 동안 바뀌었으면 그 실행은 취소된 것이다
  let disposed = false
  const get = () =>
    (loading ??= load().catch((e: unknown) => {
      loading = undefined // 다음에 다시 받는다
      throw codedError('E_FETCH', errorMessage(e))
    }))
  const start = async <T>(use: (r: LanguageRunner) => Promise<T>): Promise<T | { kind: 'cancelled' }> => {
    const mine = ++calls
    const runner = await get()
    if (disposed) throw codedError('E_DISPOSED')
    return mine === calls ? use(runner) : { kind: 'cancelled' }
  }
  return {
    language,
    async prepare(onProgress) {
      const runner = await get()
      if (disposed) throw codedError('E_DISPOSED')
      await runner.prepare(onProgress)
    },
    run: (files, opts) => start((r) => r.run(files, opts)),
    test: (files, testFiles, opts) => start((r) => r.test(files, testFiles, opts)),
    cancel() {
      calls++
      void loading?.then((r) => r.cancel(), () => undefined)
    },
    dispose() {
      calls++
      disposed = true
      void loading?.then((r) => r.dispose(), () => undefined)
    },
  }
}
