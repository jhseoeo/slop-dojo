interface Dish {
  day: number;
  name: string;
}

export function weekMenu(dishes: Dish[]): string[][] {
  const week: string[][] = [[], [], [], [], []];
  for (const dish of dishes) {
    week[dish.day].push(dish.name);
  }
  return week;
}
