import { expect, test } from "vitest";
import { visitedCount } from "./main";

test("cells are the same when x and y are the same", () => {
  const path = [
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: 0 },
  ];
  expect(visitedCount(path)).toBe(2);
});
