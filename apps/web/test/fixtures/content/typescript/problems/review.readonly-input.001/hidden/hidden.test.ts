import { expect, test } from "vitest";
import { podium } from "./main";

test("the start list keeps its order", () => {
  const runners = [
    { name: "Ari", seconds: 62 },
    { name: "Bo", seconds: 58 },
  ];
  podium(runners);
  expect(runners.map((runner) => runner.name)).toEqual(["Ari", "Bo"]);
});
