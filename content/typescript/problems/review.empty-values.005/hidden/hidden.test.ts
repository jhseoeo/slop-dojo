import { expect, test } from "vitest";
import { stationLines } from "./main";

test("an empty station shows 0", () => {
  expect(stationLines('[{"name": "Park", "bikes": 0}]')).toEqual(["Park: 0"]);
});

test("a station without a sensor shows unknown", () => {
  expect(stationLines('[{"name": "Hill"}]')).toEqual(["Hill: unknown"]);
});
