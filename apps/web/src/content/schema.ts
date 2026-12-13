// content/SCHEMA.md의 구조체를 그대로 옮긴 zod 스키마. 모르는 필드가 있으면 실패한다(strictObject).
import { z } from 'zod'

const id = z.string().min(1)
const ids = z.array(id) // null은 안 된다 (SCHEMA.md: 비어 있으면 [])

export const TextSchema = z.strictObject({ ko: z.string(), en: z.string().optional() })

export const ConceptSchema = z.strictObject({ id, name: TextSchema })

export const PitfallSchema = z.strictObject({
  id,
  name: TextSchema,
  summary: TextSchema,
  concepts: ids,
  difficulty: z.number().int().min(1).max(3),
  detection: z.enum(['vet', 'race', 'test', 'static']),
})

export const RoundSchema = z.strictObject({ id, concepts: ids, card: id, practice: ids, assessment: ids })
export const UnitSchema = z.strictObject({ id, title: TextSchema, rounds: z.array(RoundSchema) })
export const CurriculumSchema = z.strictObject({ units: z.array(UnitSchema) })

export const IssueSchema = z.strictObject({
  pitfall: id,
  file: z.string().min(1),
  lines: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
  explanation: TextSchema,
})

const common = {
  id,
  status: z.enum(['candidate', 'approved']),
  concepts: ids,
  pitfalls: ids,
  prereqs: ids,
  prompt: TextSchema,
  generated: z.strictObject({ model: z.string(), at: z.string() }).optional(),
}

// type마다 그 유형의 spec 키 하나만 있다.
export const ProblemSchema = z.discriminatedUnion('type', [
  z.strictObject({ ...common, type: z.literal('card'), card: z.strictObject({ expectedOutput: z.string() }) }),
  z.strictObject({
    ...common,
    type: z.literal('quiz'),
    quiz: z.strictObject({
      choices: z.array(z.string()).min(2).max(6),
      answer: z.number().int().min(0),
      explanation: TextSchema,
    }),
  }),
  z.strictObject({
    ...common,
    type: z.literal('write'),
    write: z.strictObject({ mode: z.enum(['blank', 'function']), explanation: TextSchema }),
  }),
  z.strictObject({ ...common, type: z.literal('review'), review: z.strictObject({ issues: z.array(IssueSchema).min(1) }) }),
])

export type Text = z.infer<typeof TextSchema>
export type Concept = z.infer<typeof ConceptSchema>
export type Pitfall = z.infer<typeof PitfallSchema>
export type Issue = z.infer<typeof IssueSchema>
export type Round = z.infer<typeof RoundSchema>
export type Unit = z.infer<typeof UnitSchema>
export type Curriculum = z.infer<typeof CurriculumSchema>
export type Problem = z.infer<typeof ProblemSchema>
export type ProblemType = Problem['type']
