interface Route {
  from: string;
  to: string;
}

interface Fare {
  route: Route;
  won: number;
}

export function monthTotal(rides: Route[], table: Fare[]): number {
  const fares = new Map<string, number>();
  for (const fare of table) {
    fares.set(
      // the same text for the same two stations
      `${fare.route.from}/${fare.route.to}`,
      fare.won,
    );
  }
  let total = 0;
  for (const ride of rides) {
    const key = `${ride.from}/${ride.to}`;
    total += fares.get(key) ?? 0;
  }
  return total;
}
