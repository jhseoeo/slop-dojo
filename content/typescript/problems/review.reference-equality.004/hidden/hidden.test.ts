import { expect, test } from "vitest";
import { visitText } from "./main";

test("the home saved at sign-up is on today's route", () => {
  const route = [
    { dong: 101, ho: 302 },
    { dong: 101, ho: 1204 },
  ];
  expect(visitText(route, { dong: 101, ho: 1204 })).toBe("1 ahead of you");
});
