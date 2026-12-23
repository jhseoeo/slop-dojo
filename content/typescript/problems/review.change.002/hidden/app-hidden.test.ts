import { expect, test } from "vitest";
import { openApp } from "./main";

const text = (a: boolean, b: boolean, c = true) =>
  JSON.stringify([
    { id: "A1", place: "Floor 1", inUse: a, doneAt: "2026-05-01T09:30:00Z" },
    { id: "B2", place: "Floor 2", inUse: b, doneAt: "2026-05-01T11:00:00Z" },
    { id: "B3", place: "Floor 2", inUse: c },
  ]);

test("a charger with the bell on sends one message when it is free", async () => {
  const sent: string[] = [];
  const app = openApp((message) => {
    sent.push(message);
    return Promise.resolve();
  });
  await app.receive(text(true, true));
  app.tapBell("B2");
  await app.receive(text(false, true, false));
  expect(sent).toEqual([]);
  await app.receive(text(true, false));
  await app.receive(text(true, false));
  expect(sent).toEqual(["Floor 2 is free"]);
});

test("the bell can be turned off after the list is read again", async () => {
  const sent: string[] = [];
  const app = openApp((message) => {
    sent.push(message);
    return Promise.resolve();
  });
  await app.receive(text(true, true));
  app.tapBell("B2");
  await app.receive(text(true, true));
  app.tapBell("B2");
  await app.receive(text(true, false));
  expect(sent).toEqual([]);
});

test("a finished car from the server is shown as done", async () => {
  const app = openApp(() => Promise.resolve());
  await app.receive(text(true, true));
  expect(app.cards(new Date("2026-05-01T09:40:00Z"))).toEqual([
    "Floor 1: done, not moved yet",
    "Floor 2: charging",
    "Floor 2: charging",
  ]);
});
