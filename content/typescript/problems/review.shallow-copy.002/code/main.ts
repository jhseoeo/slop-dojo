interface Ingredient {
  name: string;
  grams: number;
}

export function forServings(
  recipe: Ingredient[],
  servings: number,
): Ingredient[] {
  const scaled = [...recipe];
  for (const item of scaled) {
    item.grams *= servings;
  }
  return scaled;
}
