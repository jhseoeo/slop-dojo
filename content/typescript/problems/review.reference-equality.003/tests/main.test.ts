import { expect, test } from "vitest";
import { asksToSave, brighten } from "./main";

test("closing right away does not ask", () => {
  const opened = { brightness: 50, contrast: 50 };
  expect(asksToSave(opened, opened)).toBe(false);
});

test("a brighter photo asks", () => {
  const opened = { brightness: 50, contrast: 50 };
  expect(asksToSave(opened, brighten(opened, 10))).toBe(true);
});

test("another contrast asks", () => {
  const opened = { brightness: 50, contrast: 50 };
  expect(asksToSave(opened, { brightness: 50, contrast: 60 })).toBe(true);
});
