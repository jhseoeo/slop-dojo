import { test } from "vitest";
import { openApp } from "./main";

const list = (inUse: boolean) =>
  JSON.stringify([
    { id: "B2", place: "Floor 2", inUse, doneAt: "2026-05-01T09:30:00Z" },
  ]);

test("example", async () => {
  const sent: string[] = [];
  const app = openApp((message) => {
    sent.push(message);
    return Promise.resolve();
  });
  await app.receive(list(true));
  app.tapBell("B2");
  await app.receive(list(false));
  console.log(`> ${sent.join(", ") || "no messages"}`);
});
