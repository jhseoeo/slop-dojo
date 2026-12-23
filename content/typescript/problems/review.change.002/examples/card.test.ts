import { test } from "vitest";
import { openApp } from "./main";

const list = (inUse: boolean) =>
  JSON.stringify([
    { id: "B2", place: "Floor 2", inUse, doneAt: "2026-05-01T09:30:00Z" },
  ]);

test("example", async () => {
  const app = openApp(() => Promise.resolve());
  await app.receive(list(true));
  for (const time of ["09:20", "09:40"]) {
    console.log(
      `> ${app.cards(new Date(`2026-05-01T${time}:00Z`)).join(", ")}`,
    );
  }
});
