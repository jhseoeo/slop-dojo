import type { Charger } from "./charger";

export function cardText(charger: Charger, now: Date): string {
  if (!charger.inUse) {
    return `${charger.place}: free`;
  }
  if (charger.doneAt !== undefined && charger.doneAt <= now) {
    return `${charger.place}: done, not moved yet`;
  }
  return `${charger.place}: charging`;
}
