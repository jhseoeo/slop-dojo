import { expect, test } from "vitest";
import { asksToSave, brighten } from "./main";

test("up and back down is no change", () => {
  const opened = { brightness: 50, contrast: 50 };
  const now = brighten(brighten(opened, 10), -10);
  expect(asksToSave(opened, now)).toBe(false);
});
