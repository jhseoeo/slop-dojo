interface Checkup {
  name: string;
  drinksPerWeek?: number | null;
}

export function unansweredNames(body: string): string[] {
  const checkups = JSON.parse(body) as Checkup[];
  return checkups
    .filter((checkup) => checkup.drinksPerWeek === null)
    .map((checkup) => checkup.name);
}
