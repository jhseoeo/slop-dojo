export interface Cell {
  x: number;
  y: number;
}

export function visitedCount(path: Cell[]): number {
  const visited = new Set(path);
  return visited.size;
}
