import { expect, test } from "vitest";
import { itemsByCustomer } from "./main";

test("customers come out in the order they first ordered", () => {
  const orders = [
    { customerId: "park", item: "tea" },
    { customerId: "kim", item: "cake" },
    { customerId: "park", item: "milk" },
  ];
  expect(itemsByCustomer(orders)).toEqual([
    ["park", ["tea", "milk"]],
    ["kim", ["cake"]],
  ]);
});
