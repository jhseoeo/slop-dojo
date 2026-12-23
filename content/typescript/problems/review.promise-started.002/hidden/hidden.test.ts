import { expect, test } from "vitest";
import { sendMedicine } from "./main";

test("the drone stays on the ground in a strong wind", async () => {
  let flights = 0;
  const drone = {
    measureWind: () => Promise.resolve(14),
    takeOff: () => {
      flights += 1;
      return Promise.resolve("delivered");
    },
  };
  await sendMedicine(drone);
  expect(flights).toBe(0);
});
