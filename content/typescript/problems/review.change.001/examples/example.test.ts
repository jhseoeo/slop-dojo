import { test } from "vitest";
import { openDesk } from "./main";

test("example", () => {
  const desk = openDesk([{ name: "pump 1", place: "station", water: 3000 }]);
  desk.call("5 Station Road");
  desk.water("pump 1", 200);
  console.log(`> ${desk.screen().join(", ")}`);
  console.log(`> ${desk.reports().join(", ")}`);
});
