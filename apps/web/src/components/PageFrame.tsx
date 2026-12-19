import type { ReactNode } from 'react'

// 목록·안내 화면의 바깥 틀. 내용 최대 너비 1280px, 왼쪽 정렬 (DESIGN.md Layout).
// narrow는 같은 왼쪽 선에서 시작하되 글 너비로 좁힌다 (가운데로 모으지 않는다).
export function PageFrame({ children, narrow = false }: { children: ReactNode; narrow?: boolean }) {
  return (
    <div className="mx-auto max-w-content px-8 py-12">
      <div className={narrow ? 'max-w-3xl' : undefined}>{children}</div>
    </div>
  )
}
