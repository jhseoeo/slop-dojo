import { expect, test } from "vitest";
import { labelJson } from "./main";

test("the old sale price is erased when the sale ends", () => {
  expect(JSON.parse(labelJson({ name: "tofu", price: 2400 }))).toEqual({
    name: "tofu",
    price: 2400,
    salePrice: null,
  });
});
