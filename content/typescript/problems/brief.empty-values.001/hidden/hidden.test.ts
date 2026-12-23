import { expect, test } from "vitest";
import { changeOrder } from "./main";

test("a card the customer took off is not delivered", () => {
  const order = { to: "sora", time: "11:00", card: "Happy birthday" };
  expect(changeOrder(order, '{"card": null}').card).toBeNull();
});
