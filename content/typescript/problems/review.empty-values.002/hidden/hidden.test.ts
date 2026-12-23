import { expect, test } from "vitest";
import { posterOrder } from "./main";

test("a choice left empty on the screen gets the standard value", () => {
  const order = posterOrder({
    size: "A1",
    paper: undefined,
    copies: undefined,
  });
  expect(order).toEqual({ size: "A1", paper: "matte", copies: 1 });
});
