interface Station {
  name: string;
  bikes?: number | null;
}

export function stationLines(body: string): string[] {
  const stations = JSON.parse(body) as Station[];
  return stations.map((station) => {
    const bikes = station.bikes ?? "unknown";
    return `${station.name}: ${bikes}`;
  });
}
