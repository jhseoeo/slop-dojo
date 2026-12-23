import { expect, test } from "vitest";
import { changeVisit } from "./main";

test("null takes the helper off the visit", () => {
  const visit = { time: "10:00", helper: "mina" };
  expect(changeVisit(visit, { helper: null })).toEqual({
    time: "10:00",
    helper: null,
  });
});
