import { expect, test } from "vitest";
import { podium } from "./main";

test("the three fastest, fastest first", () => {
  const runners = [
    { name: "Ari", seconds: 62 },
    { name: "Bo", seconds: 58 },
    { name: "Cho", seconds: 71 },
    { name: "Dan", seconds: 60 },
  ];
  expect(podium(runners)).toEqual(["Bo", "Dan", "Ari"]);
});
