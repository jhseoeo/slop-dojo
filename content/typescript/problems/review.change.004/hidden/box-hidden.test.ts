import { expect, test } from "vitest";
import { openBox } from "./main";

function reader() {
  const waiting = new Map<string, (text: string) => void>();
  return {
    read: (photo: string) =>
      new Promise<string>((resolve) => {
        waiting.set(photo, resolve);
      }),
    finish: (photo: string) => waiting.get(photo)?.(`text of ${photo}`),
  };
}

const photos = () => [
  { id: 1, photo: "a.jpg", memo: "" },
  { id: 2, photo: "b.jpg", memo: "" },
];

test("a letter says reading until its own text comes", async () => {
  const { read, finish } = reader();
  const box = openBox(photos(), read);
  const first = box.readLetter();
  box.next();
  const second = box.readLetter();
  expect(box.screen()).toEqual([
    "0 of 2 read",
    "letter 2 of 2",
    "reading",
    "memo: ",
  ]);
  box.next();
  expect(box.screen()).toEqual([
    "0 of 2 read",
    "letter 1 of 2",
    "reading",
    "memo: ",
  ]);
  finish("b.jpg");
  await second;
  expect(box.screen()).toEqual([
    "1 of 2 read",
    "letter 1 of 2",
    "reading",
    "memo: ",
  ]);
  finish("a.jpg");
  await first;
  expect(box.screen()).toEqual([
    "2 of 2 read",
    "letter 1 of 2",
    "text of a.jpg",
    "memo: ",
  ]);
});

test("a memo written while a letter is read stays", async () => {
  const { read, finish } = reader();
  const box = openBox(photos(), read);
  const done = box.readLetter();
  box.writeMemo("from Busan");
  finish("a.jpg");
  await done;
  expect(box.screen()).toEqual([
    "1 of 2 read",
    "letter 1 of 2",
    "text of a.jpg",
    "memo: from Busan",
  ]);
});

test("the text goes to the letter it was read from", async () => {
  const { read, finish } = reader();
  const box = openBox(photos(), read);
  const done = box.readLetter();
  box.next();
  expect(box.screen()).toEqual(["0 of 2 read", "letter 2 of 2", "memo: "]);
  finish("a.jpg");
  await done;
  expect(box.screen()).toEqual(["1 of 2 read", "letter 2 of 2", "memo: "]);
  box.next();
  expect(box.screen()).toEqual([
    "1 of 2 read",
    "letter 1 of 2",
    "text of a.jpg",
    "memo: ",
  ]);
});
