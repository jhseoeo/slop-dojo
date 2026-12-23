import { expect, test } from "vitest";
import { cartTotal } from "./main";

test("a price sent as text is still a number", () => {
  const body = '[{"name":"pen","price":"1200"},{"name":"cup","price":3000}]';
  expect(cartTotal(body)).toBe(4200);
});
