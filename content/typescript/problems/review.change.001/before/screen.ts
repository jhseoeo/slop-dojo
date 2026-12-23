import type { Board } from "./trucks";

export function screenLines(board: Board): string[] {
  return board.trucks.map((truck) => `${truck.name}: ${truck.place}`);
}
