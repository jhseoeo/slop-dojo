import { expect, test } from "vitest";
import { cardText } from "./card";
import { openApp } from "./main";
import { createWatchList } from "./watch";

const b2 = { id: "B2", place: "Floor 2", inUse: true };

test("a card tells when a finished car is still there", () => {
  const charger = { ...b2, doneAt: new Date("2026-05-01T09:30:00Z") };
  expect(cardText(charger, new Date("2026-05-01T09:00:00Z"))).toBe(
    "Floor 2: charging",
  );
  expect(cardText(charger, new Date("2026-05-01T09:40:00Z"))).toBe(
    "Floor 2: done, not moved yet",
  );
});

test("the bell turns on and off", () => {
  const list = createWatchList();
  list.toggle(b2);
  expect(list.has(b2)).toBe(true);
  list.toggle(b2);
  expect(list.has(b2)).toBe(false);
});

test("a charger without the bell sends nothing", async () => {
  const sent: string[] = [];
  const app = openApp((message) => {
    sent.push(message);
    return Promise.resolve();
  });
  await app.receive(JSON.stringify([b2]));
  await app.receive(JSON.stringify([{ ...b2, inUse: false }]));
  expect(sent).toEqual([]);
  expect(app.cards(new Date())).toEqual(["Floor 2: free"]);
});
