import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'

const css = readFileSync(new URL('../src/app/globals.css', import.meta.url), 'utf8')
const color = (name: string) => css.match(new RegExp(`--c-${name}: (#[0-9a-f]{6});`))![1]!

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

const contrast = (a: string, b: string) => {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number]
  return (light + 0.05) / (dark + 0.05)
}

// 줄 번호와 없어진 줄은 회색 글자라서 줄마다 칠한 바탕 위에서도 읽혀야 한다. rule은 고른 줄의 바탕이다.
test.each(['page', 'surface', 'screen', 'rule', 'highlighter-tint', 'jade-tint', 'red-pen-tint', 'blue-pencil-tint'])('gray text is readable on %s', (background) => {
  expect(contrast(color('graphite'), color(background))).toBeGreaterThanOrEqual(4.5)
})
