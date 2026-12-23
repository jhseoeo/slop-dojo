import { expect, test } from "vitest";
import { forServings } from "./main";

test("choosing two servings and then three shows three", () => {
  const recipe = [{ name: "rice", grams: 100 }];
  forServings(recipe, 2);
  expect(forServings(recipe, 3)).toEqual([{ name: "rice", grams: 300 }]);
});
