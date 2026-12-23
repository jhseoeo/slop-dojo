export interface Runner {
  name: string;
  seconds: number;
}

export function podium(runners: Runner[]): string[] {
  runners.sort((a, b) => a.seconds - b.seconds);
  return runners.slice(0, 3).map((runner) => runner.name);
}
