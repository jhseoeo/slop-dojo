import { expect, test } from "vitest";
import { nextWalk } from "./main";

test("last week's walk still lists the dogs that came", () => {
  const last = { date: "05-01", dogs: ["bori"] };
  nextWalk(last, "05-08", "coco");
  expect(last).toEqual({ date: "05-01", dogs: ["bori"] });
});
