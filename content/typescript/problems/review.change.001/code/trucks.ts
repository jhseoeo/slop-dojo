export interface Truck {
  name: string;
  place: string;
  water: number;
}

export interface Board {
  trucks: Truck[];
}

export function moveTruck(board: Board, name: string, place: string): void {
  board.trucks = board.trucks.map((truck) =>
    truck.name === name ? { ...truck, place } : truck,
  );
}

export function setWater(board: Board, name: string, liters: number): void {
  const truck = board.trucks.find((t) => t.name === name);
  if (truck !== undefined) {
    truck.water = liters;
  }
}
