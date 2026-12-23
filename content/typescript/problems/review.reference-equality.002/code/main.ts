interface Route {
  from: string;
  to: string;
}

interface Fare {
  route: Route;
  won: number;
}

export function monthTotal(rides: Route[], table: Fare[]): number {
  const fares = new Map<Route, number>();
  for (const fare of table) {
    fares.set(fare.route, fare.won);
  }
  let total = 0;
  for (const ride of rides) {
    total += fares.get(ride) ?? 0;
  }
  return total;
}
