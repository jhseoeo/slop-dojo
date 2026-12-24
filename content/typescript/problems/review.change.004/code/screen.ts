import type { Letter } from "./letter";

export function screenLines(
  letters: Letter[],
  at: number,
  readingId: number | null,
): string[] {
  const letter = letters[at];
  const readCount = letters.filter((l) => l.text !== undefined).length;
  const lines = [
    `${String(readCount)} of ${String(letters.length)} read`,
    `letter ${String(at + 1)} of ${String(letters.length)}`,
  ];
  if (letter.id === readingId) {
    lines.push("reading");
  } else if (letter.text !== undefined) {
    lines.push(letter.text);
  }
  lines.push(`memo: ${letter.memo}`);
  return lines;
}
