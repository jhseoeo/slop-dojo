export interface Truck {
  name: string;
  place: string;
}

export interface Board {
  trucks: Truck[];
}

export function moveTruck(board: Board, name: string, place: string): void {
  board.trucks = board.trucks.map((truck) =>
    truck.name === name ? { ...truck, place } : truck,
  );
}
