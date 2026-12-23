import { expect, test } from "vitest";
import { openDesk } from "./main";

const trucks = () => [
  { name: "pump 1", place: "station", water: 3000 },
  { name: "pump 2", place: "station", water: 3000 },
];

test("the screen lists trucks that are low on water first", () => {
  const desk = openDesk(trucks());
  desk.move("pump 2", "Mill Road");
  desk.water("pump 2", 400);
  expect(desk.screen()).toEqual([
    "pump 2: Mill Road, 400 L",
    "pump 1: station, 3000 L",
  ]);
});

test("an empty tank is shown as 0", () => {
  const desk = openDesk(trucks());
  desk.water("pump 1", 0);
  expect(desk.screen()[0]).toBe("pump 1: station, 0 L");
});

test("the report shows where the trucks were and their water", () => {
  const desk = openDesk(trucks());
  desk.water("pump 1", 2500);
  desk.call("12 Mill Road");
  desk.move("pump 1", "12 Mill Road");
  expect(desk.reports()).toEqual([
    ["pump 1: station, 2500 L", "pump 2: station, 3000 L"],
  ]);
});
