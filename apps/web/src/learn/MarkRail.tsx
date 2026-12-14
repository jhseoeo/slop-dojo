'use client'

import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react'

export type RailItem = { line: number; key: string; node: ReactNode }

const GAP = 8

// 코드 옆의 표시 칸 (DESIGN.md Layout). 항목마다 그 줄과 같은 높이에 두고, 앞 항목과 겹치면 아래로 민다
// (문서 편집기의 댓글처럼). 항목이 코드보다 아래로 내려가면 칸이 그만큼 길어진다.
// 줄 높이(글꼴을 받은 뒤)나 항목 높이(안내·채점 결과)가 바뀌면 다시 잰다.
export function MarkRail({ code, items }: { code: RefObject<HTMLElement | null>; items: RailItem[] }) {
  const box = useRef<HTMLDivElement>(null)
  const [layout, setLayout] = useState<{ tops: number[]; height: number }>({ tops: [], height: 0 })
  const lines = items.map((i) => i.line)
  const linesRef = useRef(lines)
  linesRef.current = lines
  const keys = items.map((i) => i.key).join(',')

  useLayoutEffect(() => {
    const figure = code.current
    const rail = box.current
    if (!figure || !rail) return
    function measure() {
      const base = figure!.getBoundingClientRect().top
      const children = Array.from(rail!.children) as HTMLElement[]
      const tops: number[] = []
      let bottom = -GAP
      linesRef.current.forEach((line, i) => {
        const el = figure!.querySelector<HTMLElement>(`[data-line="${line}"]`)
        const want = el ? el.getBoundingClientRect().top - base : 0
        const top = Math.max(want, bottom + GAP)
        tops.push(top)
        bottom = top + (children[i]?.offsetHeight ?? 0)
      })
      const height = Math.max(figure!.offsetHeight, bottom)
      setLayout((prev) =>
        prev.height === height && prev.tops.length === tops.length && prev.tops.every((t, i) => t === tops[i]) ? prev : { tops, height },
      )
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(figure)
    for (const c of Array.from(rail.children)) ro.observe(c)
    return () => ro.disconnect()
  }, [code, keys])

  return (
    <div ref={box} data-rail className="relative" style={{ height: layout.height || undefined }}>
      {items.map((it, i) => (
        <div
          key={it.key}
          data-rail-item={it.line}
          className="absolute inset-x-0 space-y-2 rounded-lg border border-rule bg-surface p-3"
          style={{ top: layout.tops[i] ?? 0 }}
        >
          {it.node}
        </div>
      ))}
    </div>
  )
}
