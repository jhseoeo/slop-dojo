// content/SCHEMA.md의 struct를 그대로 옮긴 zod 스키마. 모르는 필드가 있으면 실패한다(strictObject).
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
  kind: z.enum(['structure', 'idiom']),
})

// optional: 레슨을 끝낸 뒤 골라 푸는 쓰기 문제. 단계 수와 진도에 넣지 않는다.
// moreCards: card 바로 뒤에 이어 보여 줄 카드. 진도에는 카드가 몇 장이든 한 단계다 (learn/stepNumber.ts).
export const RoundSchema = z.strictObject({ id, concepts: ids, card: id, moreCards: ids.optional(), practice: ids, assessment: ids, optional: ids.optional() })
export const UnitSchema = z.strictObject({ id, title: TextSchema, rounds: z.array(RoundSchema) })
export const CurriculumSchema = z.strictObject({ units: z.array(UnitSchema) })

export const IssueSchema = z.strictObject({
  kind: z.enum(['mismatch', 'practice']),
  pitfall: id,
  file: z.string().min(1),
  lines: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
  alsoLines: z.array(z.strictObject({ file: z.string().min(1).optional(), line: z.number().int().min(1), why: z.string().min(1) })).optional(), // lines 밖에서 받아 줄 줄. file이 없으면 issue의 파일이다. why는 문제를 쓰는 사람의 메모라 화면에 싣지 않는다
  explanation: TextSchema,
  gradingNote: TextSchema.optional(), // 고친 것으로 치지 않을 반쪽 고침. 채점기에만 해설 뒤에 이어 보낸다(graderExplanation). 화면에 싣지 않는다
  instruction: TextSchema,
  // 이 어긋난 곳 때문에 code/가 잘못 도는 때 하나. file은 examples/의 파일이고 단계마다 "> 출력"을 한 줄씩 찍는다. out은 검증기만 본다
  example: z.strictObject({ file: z.string().min(1), steps: z.array(z.strictObject({ does: TextSchema, out: z.string().min(1) })).min(1) }).optional(),
  trace: TextSchema.optional(), // 틀린 지시의 채점 글이 정답을 말해서 가려졌을 때 그 자리에 보여 줄, 따라가 볼 상황. 무엇이 나오는지는 묻기만 한다
  hiddenTests: z.array(z.string()).default([]), // mismatch는 1개 이상, practice는 없음(Go가 omitempty로 키를 뺀다). Go validate가 검사
})

// 고칠 것 없는 리뷰의 해설: 고칠 곳처럼 보이지만 이 요청에서는 맞는 줄과 그 이유.
export const CleanNoteSchema = z.strictObject({ file: z.string().min(1), lines: IssueSchema.shape.lines, explanation: TextSchema })

export const ConditionSchema = z.strictObject({ pitfall: id, text: TextSchema, explanation: TextSchema, gradingNote: IssueSchema.shape.gradingNote })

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
  z.strictObject({
    ...common,
    type: z.literal('review'),
    review: z
      .strictObject({
        change: z.literal(true).optional(), // 파일 여럿을 건드린 변경. before/에 바뀌기 전의 파일이 있다
        request: TextSchema,
        summary: z.strictObject({
          choices: z.array(TextSchema).min(3).max(4),
          answer: z.number().int().min(0),
          explanation: TextSchema,
        }),
        issues: z.array(IssueSchema),
        clean: z.array(CleanNoteSchema).min(1).optional(),
      })
      // 고칠 것이 있거나(issues) 없거나(clean) 둘 중 하나다.
      .refine((r) => (r.issues.length > 0) !== (r.clean !== undefined), 'review needs either issues or clean'),
  }),
  z.strictObject({
    ...common,
    type: z.literal('brief'),
    brief: z.strictObject({ request: TextSchema, conditions: z.array(ConditionSchema).min(1).max(5) }),
  }),
])

export type Text = z.infer<typeof TextSchema>
export type Concept = z.infer<typeof ConceptSchema>
export type Pitfall = z.infer<typeof PitfallSchema>
export type Condition = z.infer<typeof ConditionSchema>
export type Issue = z.infer<typeof IssueSchema>
export type Round = z.infer<typeof RoundSchema>
export type Unit = z.infer<typeof UnitSchema>
export type Curriculum = z.infer<typeof CurriculumSchema>
export type Problem = z.infer<typeof ProblemSchema>
export type ProblemType = Problem['type']
