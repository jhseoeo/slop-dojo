// 화면은 DESIGN.md 토큰(bg-page, text-ink…)만 쓴다. Tailwind 기본 색과 dark: 변형이 다시 들어오지 않게 막는다.
import { readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'

const SRC = join(import.meta.dirname, '../src')
const files = (readdirSync(SRC, { recursive: true }) as string[]).filter((f) => f.endsWith('.tsx'))
const PALETTE = /\b(zinc|gray|slate|amber|emerald|rose|sky|orange|red|green|blue|yellow)-\d{2,3}\b/
const DARK = /\bdark:/

test('components use design tokens only', () => {
  const bad = files.filter((f) => {
    const s = readFileSync(join(SRC, f), 'utf8')
    return PALETTE.test(s) || DARK.test(s)
  })
  expect(bad).toEqual([])
})

test('globals.css does not use the default palette', () => {
  const css = readFileSync(join(SRC, 'app/globals.css'), 'utf8')
  expect(css).not.toMatch(/--color-(zinc|gray|amber|emerald|rose|sky|orange)-/)
})
