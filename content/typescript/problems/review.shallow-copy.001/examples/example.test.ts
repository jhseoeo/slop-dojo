import { test } from "vitest";
import { nextWalk } from "./main";

test("example", () => {
  const last = { date: "05-01", dogs: ["bori"] };
  for (const walk of [nextWalk(last, "05-08", "coco"), last]) {
    console.log(`> ${walk.date}: ${walk.dogs.join(", ")}`);
  }
});
