import type { Tank } from "./tank";

export interface Handover {
  keeper: string;
  tanks: Tank[];
}

export function handOver(
  handovers: Handover[],
  keeper: string,
  tanks: Tank[],
): void {
  handovers.push({ keeper, tanks: tanks.map((tank) => ({ ...tank })) });
}
