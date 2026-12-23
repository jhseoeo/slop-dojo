import { expect, test } from "vitest";
import { openDesk } from "./main";

test("the report keeps the water from the time of the call", () => {
  const desk = openDesk([
    { name: "pump 1", place: "station", water: 3000 },
    { name: "pump 2", place: "station", water: 2800 },
  ]);
  desk.move("pump 1", "12 Mill Road");
  desk.call("3 Hill Street");
  desk.water("pump 1", 200);
  desk.call("9 Lake Road");
  desk.water("pump 1", 1500);
  expect(desk.reports()).toEqual([
    ["pump 1: 12 Mill Road, 3000 L", "pump 2: station, 2800 L"],
    ["pump 1: 12 Mill Road, 200 L", "pump 2: station, 2800 L"],
  ]);
  expect(desk.screen()).toEqual([
    "pump 1: 12 Mill Road, 1500 L",
    "pump 2: station, 2800 L",
  ]);
});
