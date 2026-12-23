import type { Charger } from "./charger";

export function cardText(charger: Charger): string {
  return `${charger.place}: ${charger.inUse ? "in use" : "free"}`;
}
