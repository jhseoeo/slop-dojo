// 워드마크: slop-dojo 글자 아래 절반을 형광펜 한 줄이 덮는다 (DESIGN.md Overview: 대담함은 한 곳에만).
export function Wordmark({ label }: { label: string }) {
  return (
    <span className="wordmark" aria-label={label}>
      <span aria-hidden>slop-dojo</span>
    </span>
  )
}
