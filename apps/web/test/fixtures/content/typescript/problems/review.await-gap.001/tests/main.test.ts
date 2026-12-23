import { expect, test } from "vitest";
import { RateCache } from "./main";

test("the second read does not call the bank", async () => {
  let calls = 0;
  const cache = new RateCache(() => {
    calls += 1;
    return Promise.resolve(1380);
  });
  expect(await cache.get("USD")).toBe(1380);
  expect(await cache.get("USD")).toBe(1380);
  expect(calls).toBe(1);
});
