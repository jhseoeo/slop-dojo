import { expect, test } from "vitest";
import { RateCache } from "./main";

test("reads at the same time share one call", async () => {
  let calls = 0;
  const cache = new RateCache(() => {
    calls += 1;
    return Promise.resolve(1380);
  });
  const both = await Promise.all([cache.get("USD"), cache.get("USD")]);
  expect(both).toEqual([1380, 1380]);
  expect(calls).toBe(1);
});
