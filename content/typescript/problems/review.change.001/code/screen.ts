import type { Board } from "./trucks";

const LOW_WATER = 1000;

export function screenLines(board: Board): string[] {
  const low = board.trucks.filter((truck) => truck.water < LOW_WATER);
  low.sort((a, b) => a.water - b.water);
  const rest = board.trucks.filter((truck) => !low.includes(truck));
  return [...low, ...rest].map(
    (truck) => `${truck.name}: ${truck.place}, ${String(truck.water)} L`,
  );
}
