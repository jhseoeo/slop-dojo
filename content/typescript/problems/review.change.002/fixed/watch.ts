import type { Charger } from "./charger";

export function createWatchList() {
  const watched = new Set<string>();
  return {
    toggle(charger: Charger): void {
      if (!watched.delete(charger.id)) {
        watched.add(charger.id);
      }
    },
    has(charger: Charger): boolean {
      return watched.has(charger.id);
    },
  };
}
