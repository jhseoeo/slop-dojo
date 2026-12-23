import { expect, test } from "vitest";
import { unansweredNames } from "./main";

test("people who skipped the question are listed", () => {
  const body = `[
    {"name": "mina", "drinksPerWeek": 2},
    {"name": "joon", "drinksPerWeek": null},
    {"name": "sora", "drinksPerWeek": 0}
  ]`;
  expect(unansweredNames(body)).toEqual(["joon"]);
});

test("no forms", () => {
  expect(unansweredNames("[]")).toEqual([]);
});
