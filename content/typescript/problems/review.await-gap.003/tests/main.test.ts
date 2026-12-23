import { expect, test } from "vitest";
import { openPill } from "./main";

test("shows the dose of the pill", async () => {
  const screen = { pill: "", dose: "" };
  await openPill(screen, "blue", () => Promise.resolve("2 a day"));
  expect(screen).toEqual({ pill: "blue", dose: "2 a day" });
});

test("shows loading until the answer comes", () => {
  const screen = { pill: "blue", dose: "2 a day" };
  void openPill(screen, "red", () => new Promise(() => undefined));
  expect(screen).toEqual({ pill: "red", dose: "loading" });
});
