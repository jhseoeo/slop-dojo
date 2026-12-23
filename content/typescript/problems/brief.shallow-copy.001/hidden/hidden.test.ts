import { expect, test } from "vitest";
import { reprice } from "./main";

test("the last quote still shows the price it was sent with", () => {
  const first = { no: "Q-1", items: [{ name: "ladder", price: 900000 }] };
  reprice(first, "Q-2", "ladder", 700000);
  expect(first).toEqual({
    no: "Q-1",
    items: [{ name: "ladder", price: 900000 }],
  });
});
