import { test } from "vitest";
import { weekMenu } from "./main";

test("example", () => {
  const week = weekMenu([
    { day: 0, name: "bibimbap" },
    { day: 1, name: "curry" },
  ]);
  console.log(`> ${week[0]?.join(", ") || "no lunch"}`);
});
