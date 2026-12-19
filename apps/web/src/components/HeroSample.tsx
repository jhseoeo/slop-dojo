'use client'

import { CodeView } from '@/code/CodeView'
import type { HighlightedLine } from '@/code/highlight'

// 홈 첫 화면의 예시 코드: 수상한 줄 하나에 형광펜과 잡았다 도장 (DESIGN.md Motion: 홈에서만 로드 때 한 번 그어진다).
// CodeView는 줄 상태를 함수로 받으므로 클라이언트에서 감싼다.
export function HeroSample({ name, lines, marked, stamp }: { name: string; lines: HighlightedLine[]; marked: number; stamp: string }) {
  return (
    <CodeView
      file={{ name, lines }}
      lineState={(n) => (n === marked ? 'selected' : 'none')}
      lineNote={(n) => (n === marked ? <span className="stamp hero-stamp">{stamp}</span> : null)}
    />
  )
}
