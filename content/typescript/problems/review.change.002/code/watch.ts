import type { Charger } from "./charger";

export function createWatchList() {
  const watched = new Set<Charger>();
  return {
    toggle(charger: Charger): void {
      if (!watched.delete(charger)) {
        watched.add(charger);
      }
    },
    has(charger: Charger): boolean {
      return watched.has(charger);
    },
  };
}
