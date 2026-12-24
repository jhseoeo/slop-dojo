import { test } from "vitest";
import { openPill } from "./main";

test("example", async () => {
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
  console.log(`> ${screen.pill}: ${screen.dose}`);
});
