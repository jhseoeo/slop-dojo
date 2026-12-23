import { expect, test } from "vitest";
import { changeVisit } from "./main";

const visit = { time: "10:00", helper: "mina" };

test("only the time changes", () => {
  expect(changeVisit(visit, { time: "14:00" })).toEqual({
    time: "14:00",
    helper: "mina",
  });
});

test("another helper takes the visit", () => {
  expect(changeVisit(visit, { helper: "joon" })).toEqual({
    time: "10:00",
    helper: "joon",
  });
});
