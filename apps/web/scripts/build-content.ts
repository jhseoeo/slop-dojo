// content/<언어>/ → src/generated/content-go.json. predev·prebuild가 부른다.
//   PROLANG_CONTENT_DIR         콘텐츠 폴더 (기본: 저장소의 content/go)
//   PROLANG_INCLUDE_CANDIDATES  1이면 candidate 문제도 넣는다 (개발용)
import { mkdir, writeFile } from 'node:fs/promises'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildContentBundle } from '../src/content/build.ts'

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const dir = resolve(app, process.env.PROLANG_CONTENT_DIR ?? '../../content/go')
const includeCandidates = process.env.PROLANG_INCLUDE_CANDIDATES === '1'
const out = resolve(app, 'src/generated/content-go.json')

const bundle = await buildContentBundle(dir, { includeCandidates })
await mkdir(dirname(out), { recursive: true })
await writeFile(out, JSON.stringify(bundle))
console.log(
  `content: ${Object.keys(bundle.problems).length} problems from ${dir}${includeCandidates ? ' (including candidates)' : ''} → ${out}`,
)
