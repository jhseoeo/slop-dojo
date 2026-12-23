import { expect, test } from "vitest";
import { itemsByCustomer } from "./main";

test("customers with number ids keep that order too", () => {
  const orders = [
    { customerId: "20", item: "tea" },
    { customerId: "3", item: "cake" },
  ];
  expect(itemsByCustomer(orders).map(([id]) => id)).toEqual(["20", "3"]);
});
