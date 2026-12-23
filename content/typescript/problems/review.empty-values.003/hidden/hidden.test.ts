import { expect, test } from "vitest";
import { unansweredNames } from "./main";

test("people who got the short form are not asked again", () => {
  const body = `[
    {"name": "mina"},
    {"name": "joon", "drinksPerWeek": null}
  ]`;
  expect(unansweredNames(body)).toEqual(["joon"]);
});
