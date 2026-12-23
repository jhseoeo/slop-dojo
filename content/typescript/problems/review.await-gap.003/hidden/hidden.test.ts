import { expect, test } from "vitest";
import { openPill } from "./main";

test("a late answer does not go under another pill", async () => {
  const screen = { pill: "", dose: "" };
  const send = new Map<string, (dose: string) => void>();
  const fetchDose = (pill: string) =>
    new Promise<string>((done) => {
      send.set(pill, done);
    });
  const blue = openPill(screen, "blue", fetchDose);
  const red = openPill(screen, "red", fetchDose);
  send.get("blue")?.("2 a day");
  await blue;
  expect(screen).toEqual({ pill: "red", dose: "loading" });
  send.get("red")?.("1 a week");
  await red;
  expect(screen).toEqual({ pill: "red", dose: "1 a week" });
});

test("the first answer comes last", async () => {
  const screen = { pill: "", dose: "" };
  const send = new Map<string, (dose: string) => void>();
  const fetchDose = (pill: string) =>
    new Promise<string>((done) => {
      send.set(pill, done);
    });
  const blue = openPill(screen, "blue", fetchDose);
  const red = openPill(screen, "red", fetchDose);
  send.get("red")?.("1 a week");
  await red;
  send.get("blue")?.("2 a day");
  await blue;
  expect(screen).toEqual({ pill: "red", dose: "1 a week" });
});
