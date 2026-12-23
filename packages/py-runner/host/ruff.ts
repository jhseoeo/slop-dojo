// ruff로 형식과 lint를 본다. 규칙은 전부 켜고, 코드가 아니라 문서나 취향을 보는 것만 뺀다.
import type { SourceFile } from '@prolang/runner'
import { PositionEncoding, Workspace } from '@astral-sh/ruff-wasm-nodejs'

const OPTIONS = {
  'target-version': 'py314',
  lint: {
    preview: true,
    'explicit-preview-rules': true, // 아직 다듬는 중인 규칙은 이름을 적은 것만 켠다
    select: ['ALL', 'B909'], // B909: 돌고 있는 list를 고친다
    ignore: [
      'D', // docstring
      'CPY', // 저작권 표시
      'COM812', // ruff format과 겹친다 (ruff 문서가 끄라고 한다)
      'INP001', // __init__.py. 파일이 한 폴더에 있는 문제에는 없다
      'S101', // assert. pytest는 assert로 쓴다
      'PLR2004', // 이름 없는 숫자
      'T201', // print
      'TC', // 타입에만 쓰는 import의 자리
      'EM', // 에러 메시지를 변수에 담기
      'TRY003', // 긴 에러 메시지
    ],
    isort: { 'known-first-party': ['main'] },
  },
}
let workspace: Workspace | undefined
const ruff = () => (workspace ??= new Workspace(OPTIONS, PositionEncoding.Utf32))

type Message = { code: string | null; message: string; start_location: { row: number; column: number } }

export function lint(f: SourceFile): string[] {
  return (ruff().check(f.content) as Message[]).map((m) => `${f.name}:${m.start_location.row}:${m.start_location.column}: ${m.code ?? 'syntax'} ${m.message}`)
}

export const formatted = (content: string): boolean => ruff().format(content) === content
