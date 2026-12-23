// content/<언어>/ → src/generated/content-<언어>.json (언어마다 하나) + src/generated/content-index.ts. predev·prebuild가 부른다.
//   PROLANG_CONTENT_DIR         언어 폴더들의 부모 폴더 (기본: 저장소의 content). 그 안의 <언어 id>/ 폴더를 읽는다.
//                               e2e는 test/fixtures/content (typescript/는 확인용 문제다). content/go처럼 언어 폴더를 바로 가리키면 실패한다.
//   PROLANG_INCLUDE_CANDIDATES  1이면 candidate 문제도 넣는다 (개발용)
// src/languages.ts에 있는 언어만 읽는다. 열린(open) 언어의 폴더가 없으면 실패, 준비 중 언어는 폴더가 있을 때만 싣는다.
import { existsSync } from 'node:fs'
import { mkdir, readdir, rm, writeFile } from 'node:fs/promises'
import { join, resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildContentBundle } from '../src/content/build.ts'
import { LANGUAGES, isLanguageId } from '../src/languages.ts'

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = resolve(app, process.env.PROLANG_CONTENT_DIR ?? '../../content')
const includeCandidates = process.env.PROLANG_INCLUDE_CANDIDATES === '1'
const outDir = resolve(app, 'src/generated')

if (existsSync(join(root, 'curriculum.json'))) {
  throw new Error(`${root} is a language folder; PROLANG_CONTENT_DIR must point to its parent (e.g. content, not content/go)`)
}
for (const e of await readdir(root, { withFileTypes: true })) {
  if (e.isDirectory() && !isLanguageId(e.name)) console.warn(`content: skip ${join(root, e.name)} (not in src/languages.ts)`)
}

await mkdir(outDir, { recursive: true })
for (const name of await readdir(outDir)) if (/^content-.*\.json$/.test(name)) await rm(join(outDir, name))

const built: string[] = []
for (const lang of LANGUAGES) {
  const dir = join(root, lang.id)
  if (!existsSync(dir)) {
    if (lang.status === 'open') throw new Error(`content: ${lang.id} is open but ${dir} does not exist`)
    continue
  }
  const bundle = await buildContentBundle(dir, { includeCandidates })
  const out = join(outDir, `content-${lang.id}.json`)
  await writeFile(out, JSON.stringify(bundle))
  built.push(lang.id)
  console.log(
    `content: ${lang.id}: ${Object.keys(bundle.problems).length} problems from ${dir}${includeCandidates ? ' (including candidates)' : ''} → ${out}`,
  )
}

// 서버(src/content/server.ts)가 읽는 목록. 번들 JSON을 정적으로 import해야 Next가 서버 번들에 넣는다.
const index = [
  '// 생성된 파일 (scripts/build-content.ts). 고치지 말 것.',
  ...built.map((id, i) => `import b${i} from './content-${id}.json'`),
  '',
  `export const bundles = { ${built.map((id, i) => `${JSON.stringify(id)}: b${i}`).join(', ')} }`,
  '',
].join('\n')
await writeFile(join(outDir, 'content-index.ts'), index)
