import { expect, test } from "vitest";
import { findDriver } from "./main";

const company = (driver: Promise<string>) => ({
  call: () => driver,
  cancel: () => Promise.resolve(),
});
const never = new Promise<string>(() => undefined);

test("the near company answers in time", async () => {
  const near = company(Promise.resolve("Kim"));
  const far = company(Promise.resolve("Lee"));
  expect(await findDriver(near, far, () => never)).toBe("Kim");
});

test("the far company is called after five minutes", async () => {
  const near = company(never);
  const far = company(Promise.resolve("Lee"));
  expect(await findDriver(near, far, () => Promise.resolve("late"))).toBe(
    "Lee",
  );
});
