interface Plan {
  title: string;
  day: Date;
}

export function plansOn(plans: Plan[], day: Date): string[] {
  return plans
    .filter((plan) => plan.day.getTime() === day.getTime())
    .map((plan) => plan.title);
}
