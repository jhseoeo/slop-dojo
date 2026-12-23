import { expect, test } from "vitest";
import { takeNumber } from "./main";

test("two machines at the same time print different numbers", async () => {
  const desk = { last: 11 };
  const printed: number[] = [];
  const print = (next: number) => {
    printed.push(next);
    return Promise.resolve(`No. ${next}`);
  };
  const both = await Promise.all([
    takeNumber(desk, print),
    takeNumber(desk, print),
  ]);
  expect(printed).toEqual([12, 13]);
  expect(both).toEqual(["No. 12", "No. 13"]);
});
