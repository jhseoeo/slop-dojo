import { test } from "vitest";
import { monthTotal } from "./main";

test("example", () => {
  const rides = [{ from: "Suwon", to: "Seoul" }];
  const table = [{ route: { to: "Seoul", from: "Suwon" }, won: 1400 }];
  console.log(`> ${String(monthTotal(rides, table))} won`);
});
