import { expect, test } from "vitest";
import { nextWalk } from "./main";

test("the new dog joins the next walk", () => {
  const last = { date: "05-01", dogs: ["bori"] };
  expect(nextWalk(last, "05-08", "coco")).toEqual({
    date: "05-08",
    dogs: ["bori", "coco"],
  });
});
