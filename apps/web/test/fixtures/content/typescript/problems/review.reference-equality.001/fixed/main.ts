export interface Cell {
  x: number;
  y: number;
}

export function visitedCount(path: Cell[]): number {
  const visited = new Set(path.map((c) => `${c.x},${c.y}`));
  return visited.size;
}
