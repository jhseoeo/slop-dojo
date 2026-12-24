import { test } from "vitest";
import { openLocker } from "./main";

test("example", async () => {
  let signals = 0;
  const unlock = () => {
    signals += 1;
    return signals < 3
      ? Promise.reject(new Error("no signal"))
      : Promise.resolve("open");
  };
  const answer = await openLocker(unlock);
  console.log(`> ${answer}`);
});
