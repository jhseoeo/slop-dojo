import { expect, test } from "vitest";
import { visitText } from "./main";

const route = [
  { dong: 101, ho: 302 },
  { dong: 101, ho: 1204 },
  { dong: 103, ho: 501 },
];

test("counts the homes before yours", () => {
  expect(visitText(route, route[2])).toBe("2 ahead of you");
});

test("a home that is not on the route", () => {
  expect(visitText(route, { dong: 105, ho: 101 })).toBe("no visit today");
});
