import { expect, test } from "vitest";
import { reprice } from "./main";

test("the new quote has the new number and price", () => {
  const first = {
    no: "Q-1",
    items: [
      { name: "truck", price: 4000000 },
      { name: "ladder", price: 900000 },
    ],
  };
  expect(reprice(first, "Q-2", "ladder", 700000)).toEqual({
    no: "Q-2",
    items: [
      { name: "truck", price: 4000000 },
      { name: "ladder", price: 700000 },
    ],
  });
});
