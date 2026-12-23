import { cardText } from "./card";
import type { Charger } from "./charger";
import { readChargers } from "./server";

export function openApp() {
  let chargers: Charger[] = [];
  return {
    receive: (text: string) => {
      chargers = readChargers(text);
    },
    cards: () => chargers.map((charger) => cardText(charger)),
  };
}
