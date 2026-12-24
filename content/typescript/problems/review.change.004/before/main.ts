import { putBack, type Letter } from "./letter";
import { screenLines } from "./screen";

export function openBox(first: Letter[]) {
  let letters = first;
  let at = 0;
  return {
    next: () => {
      at = (at + 1) % letters.length;
    },
    writeMemo: (memo: string) => {
      letters = putBack(letters, { ...letters[at], memo });
    },
    screen: () => screenLines(letters, at),
  };
}
