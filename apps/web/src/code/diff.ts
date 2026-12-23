// 변경 리뷰의 바뀐 줄. 줄 단위로 가장 긴 공통 부분을 찾아 새 줄과 없어진 줄을 가른다. 파일이 짧아서 표를 통째로 만든다.
export type LineDiff = {
  added: number[] // 새 파일의 줄 번호 (1부터)
  removed: { at: number; line: number }[] // 없어진 줄. line은 옛 파일의 줄 번호, at은 그 자리 바로 다음에 오는 새 파일의 줄 번호(끝이면 줄 수 + 1)
}

export function diffLines(before: string[], after: string[]): LineDiff {
  const n = before.length
  const m = after.length
  const lcs = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0))
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) lcs[i]![j] = before[i] === after[j] ? lcs[i + 1]![j + 1]! + 1 : Math.max(lcs[i + 1]![j]!, lcs[i]![j + 1]!)
  }
  const diff: LineDiff = { added: [], removed: [] }
  let i = 0
  let j = 0
  while (i < n || j < m) {
    if (i < n && j < m && before[i] === after[j]) {
      i++
      j++
    } else if (i < n && (j === m || lcs[i + 1]![j]! >= lcs[i]![j + 1]!)) diff.removed.push({ at: j + 1, line: ++i })
    else diff.added.push(++j)
  }
  return diff
}

// 끝 줄바꿈 뒤에는 줄이 없다 (highlightCode와 같은 규칙).
export const splitLines = (content: string): string[] => (content.endsWith('\n') ? content.slice(0, -1) : content).split('\n')
