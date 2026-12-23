import { expect, test } from "vitest";
import { weekMenu } from "./main";

test("a dish is only on its own day", () => {
  const week = weekMenu([
    { day: 0, name: "bibimbap" },
    { day: 1, name: "curry" },
  ]);
  expect(week).toEqual([["bibimbap"], ["curry"], [], [], []]);
});
