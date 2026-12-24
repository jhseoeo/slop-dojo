import { test } from "vitest";
import { openBox } from "./main";

test("example", () => {
  const box = openBox(
    [
      { id: 1, photo: "a.jpg", memo: "from Busan" },
      { id: 2, photo: "b.jpg", memo: "to Mom" },
    ],
    () => new Promise<string>(() => undefined),
  );
  void box.readLetter();
  console.log(`> ${box.screen().join(", ")}`);
  box.next();
  void box.readLetter();
  box.next();
  console.log(`> ${box.screen().join(", ")}`);
});
