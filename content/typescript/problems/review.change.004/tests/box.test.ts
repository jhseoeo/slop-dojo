import { expect, test } from "vitest";
import { openBox } from "./main";

const photos = () => [
  { id: 1, photo: "a.jpg", memo: "" },
  { id: 2, photo: "b.jpg", memo: "" },
];
const read = (photo: string) => Promise.resolve(`text of ${photo}`);

test("a letter that was read shows its text", async () => {
  const box = openBox(photos(), read);
  await box.readLetter();
  expect(box.screen()).toEqual([
    "1 of 2 read",
    "letter 1 of 2",
    "text of a.jpg",
    "memo: ",
  ]);
});

test("a letter that is being read says so", async () => {
  const box = openBox(photos(), read);
  const done = box.readLetter();
  expect(box.screen()).toEqual([
    "0 of 2 read",
    "letter 1 of 2",
    "reading",
    "memo: ",
  ]);
  await done;
});

test("a letter that was not read has no text line", () => {
  const box = openBox(photos(), read);
  box.next();
  box.writeMemo("from Busan");
  expect(box.screen()).toEqual([
    "0 of 2 read",
    "letter 2 of 2",
    "memo: from Busan",
  ]);
});
