import { expect, test } from 'vitest'
import { parseDiagnostics } from '../src/diagnostics'

test('parseDiagnostics strips /work/ and joins continuation lines', () => {
  const raw = `/work/main.go:7:17: cannot use x (variable of type int) as string value in variable declaration
/work/util.go:3:2: declared and not used: y
/work/main.go:9:5: too many arguments in call to f
\thave (number, number)
\twant (int)
`
  expect(parseDiagnostics(raw)).toEqual([
    { file: 'main.go', line: 7, column: 17, message: 'cannot use x (variable of type int) as string value in variable declaration' },
    { file: 'util.go', line: 3, column: 2, message: 'declared and not used: y' },
    { file: 'main.go', line: 9, column: 5, message: 'too many arguments in call to f\nhave (number, number)\nwant (int)' },
  ])
})

test('parseDiagnostics ignores too-many-errors, junk, and keeps non-/work files', () => {
  const raw = `# command-line-arguments
/work/main.go:1:1: bad
/work/main.go:10:2: too many errors
\tstray continuation
link.go:4:5: linker says hi
`
  expect(parseDiagnostics(raw)).toEqual([
    { file: 'main.go', line: 1, column: 1, message: 'bad' },
    { file: 'link.go', line: 4, column: 5, message: 'linker says hi' },
  ])
})
