import { expect, test } from "vitest";
import { cartTotal } from "./main";

test("a price that is not a number is an error", () => {
  expect(() => cartTotal('[{"name":"pen","price":"free"}]')).toThrow("pen");
});
