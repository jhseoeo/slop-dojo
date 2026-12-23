import type { Charger } from "./charger";

export function readChargers(text: string): Charger[] {
  const chargers = JSON.parse(text) as Charger[];
  for (const charger of chargers) {
    if (charger.doneAt !== undefined) {
      charger.doneAt = new Date(charger.doneAt);
    }
  }
  return chargers;
}
