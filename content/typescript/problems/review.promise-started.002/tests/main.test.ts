import { expect, test } from "vitest";
import { sendMedicine } from "./main";

test("the medicine is delivered on a calm day", async () => {
  const drone = {
    measureWind: () => Promise.resolve(4),
    takeOff: () => Promise.resolve("delivered"),
  };
  expect(await sendMedicine(drone)).toBe("delivered");
});

test("a strong wind is reported", async () => {
  const drone = {
    measureWind: () => Promise.resolve(14),
    takeOff: () => Promise.resolve("delivered"),
  };
  expect(await sendMedicine(drone)).toBe("too windy");
});
