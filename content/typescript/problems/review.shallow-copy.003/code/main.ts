interface Dish {
  day: number;
  name: string;
}

export function weekMenu(dishes: Dish[]): string[][] {
  const week = new Array<string[]>(5).fill([]);
  for (const dish of dishes) {
    week[dish.day].push(dish.name);
  }
  return week;
}
