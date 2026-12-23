import { expect, test } from "vitest";
import { summary } from "./main";

test("the summary has the count and the sum", () => {
  expect(summary('[{"id":"a","total":3000},{"id":"b","total":500}]')).toBe(
    "2 orders, 3500 won",
  );
});
