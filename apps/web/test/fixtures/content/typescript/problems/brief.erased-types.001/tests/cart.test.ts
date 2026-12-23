import { expect, test } from "vitest";
import { cartTotal } from "./main";

test("adds up the prices", () => {
  const body = '[{"name":"pen","price":1200},{"name":"cup","price":3000}]';
  expect(cartTotal(body)).toBe(4200);
});
