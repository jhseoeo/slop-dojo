import { test } from "vitest";
import { takeNumber } from "./main";

test("example", async () => {
  const desk = { last: 11 };
  const print = (next: number) => Promise.resolve(`No. ${String(next)}`);
  const papers = await Promise.all([
    takeNumber(desk, print),
    takeNumber(desk, print),
  ]);
  console.log(`> ${papers.join(", ")}`);
});
