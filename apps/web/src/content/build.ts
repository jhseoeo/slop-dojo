// content/<언어>/ 를 읽어 웹 앱이 쓰는 번들 하나로 만든다. scripts/build-content.ts가 빌드 전에 부른다.
// Node가 이 파일을 바로 돌리므로 상대 import에 .ts를 붙인다.
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { SourceFile } from '@prolang/runner'
import type { z } from 'zod'
import { isChange } from './change.ts'
import {
  ConceptSchema,
  CurriculumSchema,
  PitfallSchema,
  ProblemSchema,
  type Concept,
  type Curriculum,
  type Pitfall,
  type Problem,
  type ProblemType,
} from './schema.ts'

// examples: 리뷰에서 코드가 언제 어긋나는지 보여 주는 파일. 틀린 답을 낸 사람에게만 보낸다 (review/service.ts)
export type CodeDir = 'example' | 'before' | 'code' | 'starter' | 'tests' | 'examples'
export type BundledProblem = Problem & { files: Partial<Record<CodeDir, SourceFile[]>> }
export type ContentBundle = {
  concepts: Concept[]
  pitfalls: Pitfall[]
  curriculum: Curriculum
  problems: Record<string, BundledProblem>
}

// 번들에 싣는 코드 디렉터리. solution/, wrong/, hidden/, fixed/는 싣지 않는다 (SCHEMA.md 유형별 파일 배치).
const SHIPPED_DIRS: Record<ProblemType, CodeDir[]> = {
  card: ['example'],
  quiz: ['code'],
  write: ['starter', 'tests'],
  review: ['code', 'tests'],
  brief: ['code'],
}

export async function buildContentBundle(dir: string, opts: { includeCandidates: boolean }): Promise<ContentBundle> {
  const concepts = await readJson(join(dir, 'concepts.json'), ConceptSchema.array())
  const pitfalls = await readJson(join(dir, 'pitfalls.json'), PitfallSchema.array())
  const curriculum = await readJson(join(dir, 'curriculum.json'), CurriculumSchema)

  const problems: Record<string, BundledProblem> = {}
  const problemsDir = join(dir, 'problems')
  for (const entry of (await readdir(problemsDir, { withFileTypes: true })).filter((e) => e.isDirectory())) {
    const pdir = join(problemsDir, entry.name)
    const problem = await readJson(join(pdir, 'problem.json'), ProblemSchema)
    if (problem.status !== 'approved' && !opts.includeCandidates) continue
    const files: BundledProblem['files'] = {}
    // brief는 코드 없이 spec만 쓴다 (SCHEMA.md). 없는 디렉터리는 빈 목록이다.
    for (const d of SHIPPED_DIRS[problem.type]) files[d] = await readSourceFiles(join(pdir, d), problem.type === 'brief')
    if (isChange(problem)) files.before = await readSourceFiles(join(pdir, 'before'))
    if (problem.type === 'review' && problem.review.issues.some((i) => i.example)) files.examples = await readSourceFiles(join(pdir, 'examples'))
    problems[problem.id] = { ...problem, files }
  }

  return { concepts, pitfalls, curriculum: filterCurriculum(curriculum, problems), problems }
}

// 남은 문제만 가리키게 한다. 카드가 빠진 회차와 회차가 없는 단원은 뺀다.
function filterCurriculum(c: Curriculum, problems: Record<string, unknown>): Curriculum {
  const kept = (ids: string[]) => ids.filter((id) => id in problems)
  return {
    units: c.units
      .map((u) => ({
        ...u,
        rounds: u.rounds
          .filter((r) => r.card in problems)
          .map((r) => ({
            ...r,
            ...(r.moreCards && { moreCards: kept(r.moreCards) }),
            practice: kept(r.practice),
            assessment: kept(r.assessment),
            ...(r.optional && { optional: kept(r.optional) }),
          })),
      }))
      .filter((u) => u.rounds.length > 0),
  }
}

async function readJson<T extends z.ZodType>(path: string, schema: T): Promise<z.infer<T>> {
  let raw: unknown
  try {
    raw = JSON.parse(await readFile(path, 'utf8'))
  } catch (e) {
    throw new Error(`${path}: ${(e as Error).message}`)
  }
  const r = schema.safeParse(raw)
  if (!r.success) throw new Error(`${path}: ${r.error.message}`)
  return r.data
}

async function readSourceFiles(dir: string, optional = false): Promise<SourceFile[]> {
  const entries = await readdir(dir).catch((e: NodeJS.ErrnoException) => {
    if (optional && e.code === 'ENOENT') return []
    throw e
  })
  const names = entries.filter((n) => /\.(go|ts|py)$/.test(n)).sort() // 언어 폴더에는 그 언어의 파일만 있다
  return Promise.all(names.map(async (name) => ({ name, content: await readFile(join(dir, name), 'utf8') })))
}
