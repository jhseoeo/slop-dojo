import type { Letter } from "./letter";

export function screenLines(letters: Letter[], at: number): string[] {
  const letter = letters[at];
  return [
    `letter ${String(at + 1)} of ${String(letters.length)}`,
    `memo: ${letter.memo}`,
  ];
}
