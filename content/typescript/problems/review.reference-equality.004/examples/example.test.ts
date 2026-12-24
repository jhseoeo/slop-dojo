import { test } from "vitest";
import { visitText } from "./main";

test("example", () => {
  const route = [
    { dong: 101, ho: 302 },
    { dong: 101, ho: 1204 },
  ];
  console.log(`> ${visitText(route, { dong: 101, ho: 1204 })}`);
});
