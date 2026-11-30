import { expect, test } from 'vitest'
import { findImports } from '../src/imports'

test('findImports handles grouped, aliased and commented imports', () => {
  const src = `package main
// import "fake/one"
import "fmt"
import (
  r "math/rand"
  _ "embed" /* "fake/two" */
  . "strings"
  "net/http"; "os"
)
func main() { _ = "not/an/import" }`
  expect(findImports(src)).toEqual(['fmt', 'math/rand', 'embed', 'strings', 'net/http', 'os'])
})

test('findImports accepts raw-string import paths and ignores comment markers in strings', () => {
  const src = "package main\nimport `fmt`\nimport (\n  \"a//b\" // trailing\n  `c/*d`\n)\nfunc main() {}\n"
  expect(findImports(src)).toEqual(['fmt', 'a//b', 'c/*d'])
})

test('findImports returns [] without imports and dedups', () => {
  expect(findImports('package main\nfunc main() {}\n')).toEqual([])
  expect(findImports('package main\nimport "fmt"\nimport "fmt"\nvar s = "x/y"\n')).toEqual(['fmt'])
})

test('findImports stops an unterminated import group at the first declaration', () => {
  const src = 'package main\nimport (\n "fmt"\n\nfunc main(){ println("x/y") }'
  expect(findImports(src)).toEqual(['fmt'])
})

test('findImports unterminated group: later top-level strings are not imports', () => {
  expect(findImports('package main\nimport (\n "fmt"\nvar s = "x/y"\nconst c = "a/b"\n')).toEqual(['fmt'])
})
