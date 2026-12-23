import { expect, test } from "vitest";
import { summary } from "./main";

test("no orders add up to 0", () => {
  expect(summary("[]")).toBe("0 orders, 0 won");
});
