// esbuild가 글로 넣는다 (scripts/build.ts).
declare module '*.py' {
  const text: string
  export default text
}
declare module 'pyodide/pyodide.asm.mjs' {
  const createPyodideModule: unknown
  export default createPyodideModule
}
