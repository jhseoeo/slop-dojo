// 검증에만 쓰는 eslint. Go의 go vet + staticcheck 자리다.
// 흔한 규칙 묶음(eslint 추천, typescript-eslint strict·stylistic)을 그대로 쓴다. 여기서 걸리는 실수는 도구가 잡아 주니 문제로 내지 않는다.
import js from '@eslint/js'
import { ESLint } from 'eslint'
import { writeFileSync } from 'node:fs'
import { join } from 'node:path'
import tseslint from 'typescript-eslint'
import { STRICT } from '../src/compile.ts'
import { ENV_DIR } from './libs.ts'

export async function lint(dir: string, names: string[]): Promise<string[]> {
  const project = join(dir, 'tsconfig.json')
  writeFileSync(
    project,
    JSON.stringify({
      compilerOptions: { ...STRICT, target: 'es2024', lib: ['es2024'], module: 'esnext', moduleResolution: 'bundler', moduleDetection: 'force' },
      files: [...names, join(ENV_DIR, 'globals.d.ts'), join(ENV_DIR, 'vitest.d.ts')],
    }),
  )
  const eslint = new ESLint({
    cwd: dir,
    overrideConfigFile: true,
    overrideConfig: [
      js.configs.recommended,
      ...tseslint.configs.strictTypeChecked,
      ...tseslint.configs.stylisticTypeChecked,
      { languageOptions: { parserOptions: { project, tsconfigRootDir: dir } } },
      // 숫자를 템플릿에 넣는 흔한 코드까지 막는 것만 푼다 (추천 묶음과 같은 값).
      { rules: { '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }] } },
    ] as ESLint.Options['overrideConfig'],
  })
  const results = await eslint.lintFiles(names)
  return results.flatMap((r) => r.messages.map((m) => `${r.filePath.slice(dir.length + 1)}:${m.line}:${m.column}: ${m.message} (${m.ruleId ?? 'parse'})`))
}
