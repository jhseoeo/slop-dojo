import type { Tank } from "./tank";

export function tankLine(tank: Tank): string {
  return `${tank.name}: ${tank.memo}`;
}

export function screenLines(tanks: Tank[]): string[] {
  return tanks.map((tank) => tankLine(tank));
}
