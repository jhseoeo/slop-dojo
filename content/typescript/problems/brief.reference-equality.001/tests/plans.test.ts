import { expect, test } from "vitest";
import { plansOn } from "./main";

test("titles come in the order they were added", () => {
  const monday = new Date(2026, 0, 5);
  const nextMonth = new Date(2026, 1, 5);
  const plans = [
    { title: "dentist", day: monday },
    { title: "swimming", day: nextMonth },
    { title: "dinner", day: monday },
  ];
  expect(plansOn(plans, monday)).toEqual(["dentist", "dinner"]);
});
