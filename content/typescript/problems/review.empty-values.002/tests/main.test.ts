import { expect, test } from "vitest";
import { posterOrder } from "./main";

test("what the customer chose is kept", () => {
  expect(posterOrder({ size: "A1", paper: "glossy", copies: 20 })).toEqual({
    size: "A1",
    paper: "glossy",
    copies: 20,
  });
});

test("the rest is standard", () => {
  expect(posterOrder({ size: "A1" })).toEqual({
    size: "A1",
    paper: "matte",
    copies: 1,
  });
});
