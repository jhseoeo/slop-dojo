// 예시가 단계마다 찍은 줄. 테스트 도구가 찍는 줄과 섞여 나와서 앞에 "> "를 붙이기로 했다 (SCHEMA.md Issue.example, pipeline의 example.go).
export function printedSteps(stdout: string): string[] {
  return stdout.split('\n').flatMap((l) => (l.startsWith('> ') ? [l.slice(2)] : []))
}
