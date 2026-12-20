import type { ReactNode } from 'react'

// 회차 작업대 (DESIGN.md Layout 회차): 왼쪽은 코드 화면(screen), 오른쪽은 할 일(지문·질문·버튼·결과).
// 두 열은 화면 높이 안에서 따로 스크롤한다. 코드가 없으면 한 열.
// 모든 단계가 같은 비율(코드 60, 할 일 40)을 쓴다. 단계를 넘길 때 경계선이 움직이지 않는다.
export function Workspace({ code, children }: { code?: ReactNode; children: ReactNode }) {
  if (!code) {
    return (
      <div data-scroll className="h-full overflow-y-auto">
        <div className="max-w-3xl space-y-6 px-8 py-8">{children}</div>
      </div>
    )
  }
  return (
    <div className="grid h-full grid-cols-[minmax(0,3fr)_minmax(400px,2fr)]">
      <div data-scroll data-code-column className="min-h-0 space-y-4 overflow-y-auto border-r border-rule bg-screen px-6 py-6">
        {code}
      </div>
      <div data-scroll data-task-column className="min-h-0 space-y-6 overflow-y-auto px-7 py-7">
        {children}
      </div>
    </div>
  )
}
