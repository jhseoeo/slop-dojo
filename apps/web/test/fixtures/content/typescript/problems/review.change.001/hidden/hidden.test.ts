import { expect, test } from "vitest";
import { summary } from "./main";

test("totals written as text are added as numbers", () => {
  expect(summary('[{"id":"a","total":"3000"},{"id":"b","total":"500"}]')).toBe(
    "2 orders, 3500 won",
  );
});
