import { expect, test } from "vitest";
import { stationLines } from "./main";

test("each station shows how many bikes it has", () => {
  const body = '[{"name": "Park", "bikes": 7}, {"name": "Hill", "bikes": 2}]';
  expect(stationLines(body)).toEqual(["Park: 7", "Hill: 2"]);
});

test("a broken sensor shows unknown", () => {
  const body = '[{"name": "Park", "bikes": null}]';
  expect(stationLines(body)).toEqual(["Park: unknown"]);
});
