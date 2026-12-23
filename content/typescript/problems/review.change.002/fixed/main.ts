import { cardText } from "./card";
import type { Charger } from "./charger";
import { readChargers } from "./server";
import { createWatchList } from "./watch";

export function openApp(push: (message: string) => Promise<void>) {
  const watchList = createWatchList();
  let chargers: Charger[] = [];
  return {
    receive: async (text: string) => {
      chargers = readChargers(text);
      const freed = chargers.filter((c) => !c.inUse && watchList.has(c));
      for (const charger of freed) {
        watchList.toggle(charger);
      }
      await Promise.all(freed.map((c) => push(`${c.place} is free`)));
    },
    tapBell: (id: string) => {
      const charger = chargers.find((c) => c.id === id);
      if (charger !== undefined) {
        watchList.toggle(charger);
      }
    },
    cards: (now: Date) => chargers.map((charger) => cardText(charger, now)),
  };
}
