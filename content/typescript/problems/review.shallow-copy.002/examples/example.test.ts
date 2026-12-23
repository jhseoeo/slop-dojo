import { test } from "vitest";
import { forServings } from "./main";

test("example", () => {
  const recipe = [{ name: "rice", grams: 100 }];
  for (const servings of [2, 1]) {
    const [rice] = forServings(recipe, servings);
    console.log(`> ${String(rice?.name)} ${String(rice?.grams)} g`);
  }
});
