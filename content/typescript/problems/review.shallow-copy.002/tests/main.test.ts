import { expect, test } from "vitest";
import { forServings } from "./main";

test("every ingredient is scaled", () => {
  const recipe = [
    { name: "rice", grams: 100 },
    { name: "beef", grams: 60 },
  ];
  expect(forServings(recipe, 3)).toEqual([
    { name: "rice", grams: 300 },
    { name: "beef", grams: 180 },
  ]);
});
