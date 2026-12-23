interface Ingredient {
  name: string;
  grams: number;
}

export function forServings(
  recipe: Ingredient[],
  servings: number,
): Ingredient[] {
  return recipe.map((item) => ({
    ...item,
    grams: item.grams * servings,
  }));
}
