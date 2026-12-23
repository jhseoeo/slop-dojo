export interface Runner {
  name: string;
  seconds: number;
}

export function podium(runners: readonly Runner[]): string[] {
  const fastest = runners.toSorted((a, b) => a.seconds - b.seconds);
  return fastest.slice(0, 3).map((runner) => runner.name);
}
