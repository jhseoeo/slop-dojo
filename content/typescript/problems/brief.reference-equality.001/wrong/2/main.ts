interface Plan {
  title: string;
  day: Date;
}

export function plansOn(plans: Plan[], day: Date): string[] {
  const byDay = new Map<Date, string[]>();
  for (const plan of plans) {
    byDay.set(plan.day, [...(byDay.get(plan.day) ?? []), plan.title]);
  }
  return byDay.get(day) ?? [];
}
