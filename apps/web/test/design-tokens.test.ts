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

// 칠한 줄에서도 줄 번호와 구문 색이 읽혀야 한다 (WCAG AA 4.5:1).
test('line numbers, red syntax and comments stay readable on a highlighted line', () => {
  const css = readFileSync(join(SRC, 'app/globals.css'), 'utf8')
  const token = (name: string) => css.match(new RegExp(`--c-${name}: (#[0-9a-f]{6})`))![1]!
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
    })
    return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
  }
  const contrast = (text: string, bg: string) => (luminance(text) + 0.05) / (luminance(bg) + 0.05)
  for (const text of [token('graphite'), '#f97583']) expect(contrast(text, token('highlighter-tint'))).toBeGreaterThanOrEqual(4.5)
  const comment = readFileSync(join(SRC, 'code/highlight.ts'), 'utf8').match(/'--shiki-dark': '(#[0-9A-F]{6})'/)![1]!
  for (const bg of ['screen', 'rule', 'highlighter-tint', 'jade-tint', 'red-pen-tint', 'blue-pencil-tint']) {
    expect(contrast(comment, token(bg)), bg).toBeGreaterThanOrEqual(4.5)
  }
})
