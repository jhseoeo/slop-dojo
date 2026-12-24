import { test } from "vitest";
import { book } from "./main";

test("example", () => {
  const booked = [{ court: 1, hour: 9 }];
  book(booked, { court: 1, hour: 9 });
  const lines = booked.map(
    (slot) => `court ${String(slot.court)} at ${String(slot.hour)}`,
  );
  console.log(`> ${lines.join(", ")}`);
});
