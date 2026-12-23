import type { Tank } from "./tank";

export function tankLine(tank: Tank): string {
  const temp =
    tank.temp === undefined ? "not measured" : `${String(tank.temp)} °C`;
  return `${tank.name}: ${temp}, ${tank.memo}`;
}

export function screenLines(tanks: Tank[], starred: Set<Tank>): string[] {
  const first = tanks.filter((tank) => starred.has(tank));
  const rest = tanks.filter((tank) => !starred.has(tank));
  return [
    ...first.map((tank) => `* ${tankLine(tank)}`),
    ...rest.map((tank) => tankLine(tank)),
  ];
}
