import { putBack, type Letter } from "./letter";
import { screenLines } from "./screen";

export function openBox(
  first: Letter[],
  read: (photo: string) => Promise<string>,
) {
  let letters = first;
  let at = 0;
  const reading = new Set<number>();
  return {
    next: () => {
      at = (at + 1) % letters.length;
    },
    writeMemo: (memo: string) => {
      letters = putBack(letters, { ...letters[at], memo });
    },
    readLetter: async () => {
      const id = letters[at].id;
      reading.add(id);
      const text = await read(letters[at].photo);
      const now = letters.find((l) => l.id === id);
      if (now) letters = putBack(letters, { ...now, text });
      reading.delete(id);
    },
    screen: () => screenLines(letters, at, reading),
  };
}
