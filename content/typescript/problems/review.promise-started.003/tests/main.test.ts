import { expect, test } from "vitest";
import { openLocker } from "./main";

test("a locker that opens right away gets one signal", async () => {
  let signals = 0;
  const unlock = () => {
    signals += 1;
    return Promise.resolve("open");
  };
  expect(await openLocker(unlock)).toBe("open");
  expect(signals).toBe(1);
});

test("a locker that never opens", async () => {
  const unlock = () => Promise.reject(new Error("no signal"));
  expect(await openLocker(unlock)).toBe("call the office");
});
