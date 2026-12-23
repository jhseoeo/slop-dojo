import { expect, test } from "vitest";
import { findDriver } from "./main";

test("only one tow truck leaves", async () => {
  const left: string[] = [];
  let nearIsLooking = false;
  const near = {
    call: () => {
      nearIsLooking = true;
      return new Promise<string>(() => undefined);
    },
    cancel: () => {
      nearIsLooking = false;
      return Promise.resolve();
    },
  };
  const far = {
    call: () => {
      // the near company finds a driver while the far one is still looking
      if (nearIsLooking) {
        left.push("Kim");
      }
      left.push("Lee");
      return Promise.resolve("Lee");
    },
    cancel: () => Promise.resolve(),
  };
  await findDriver(near, far, () => Promise.resolve("late"));
  expect(left).toEqual(["Lee"]);
});
