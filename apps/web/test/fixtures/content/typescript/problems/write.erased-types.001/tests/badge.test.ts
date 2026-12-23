import { expect, test } from "vitest";
import { badge } from "./main";

test("the badge shows the name", () => {
  expect(badge({ name: "Mina", email: "m@example.com" }).name).toBe("Mina");
});

test("the badge holds nothing else", () => {
  expect(Object.keys(badge({ name: "Bo", email: "b@example.com" }))).toEqual([
    "name",
  ]);
});
