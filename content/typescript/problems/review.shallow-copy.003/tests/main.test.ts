import { expect, test } from "vitest";
import { weekMenu } from "./main";

test("there are five days", () => {
  expect(weekMenu([])).toHaveLength(5);
});

test("dishes of one day stay in order", () => {
  const week = weekMenu([
    { day: 2, name: "bibimbap" },
    { day: 2, name: "seaweed soup" },
  ]);
  expect(week[2]).toEqual(["bibimbap", "seaweed soup"]);
});
