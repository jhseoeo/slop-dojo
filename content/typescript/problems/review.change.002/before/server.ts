import type { Charger } from "./charger";

export function readChargers(text: string): Charger[] {
  return JSON.parse(text) as Charger[];
}
