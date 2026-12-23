import { expect, test } from "vitest";
import { plansOn } from "./main";

test("the tapped day finds the plans of that day", () => {
  const plans = [{ title: "dentist", day: new Date(2026, 0, 5) }];
  expect(plansOn(plans, new Date(2026, 0, 5))).toEqual(["dentist"]);
});
