import { expect, test } from "vitest";
import { visitedCount } from "./main";

test("a cell passed twice counts once", () => {
  const home = { x: 0, y: 0 };
  expect(visitedCount([home, { x: 1, y: 0 }, home])).toBe(2);
});
