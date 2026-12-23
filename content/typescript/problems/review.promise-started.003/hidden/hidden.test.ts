import { expect, test } from "vitest";
import { openLocker } from "./main";

test("the third signal gets through", async () => {
  let signals = 0;
  const unlock = () => {
    signals += 1;
    return signals < 3
      ? Promise.reject(new Error("no signal"))
      : Promise.resolve("open");
  };
  expect(await openLocker(unlock)).toBe("open");
});
