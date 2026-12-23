import { expect, test } from "vitest";
import { labelJson } from "./main";

test("a product on sale shows both prices", () => {
  const product = { name: "tofu", price: 2400, salePrice: 1900 };
  expect(JSON.parse(labelJson(product))).toEqual(product);
});

test("a product without a sale shows its price", () => {
  expect(labelJson({ name: "milk", price: 3100 })).toContain('"price":3100');
});
