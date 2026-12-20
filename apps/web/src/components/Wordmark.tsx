// 워드마크: 이름 아랫부분에 형광펜 한 줄 (DESIGN.md Overview: 대담함은 한 곳에만).
export function Wordmark({ label }: { label: string }) {
  return <span className="wordmark">{label}</span>
}
