import { expect, test } from "vitest";
import { monthTotal } from "./main";

test("every ride adds its fare", () => {
  const home = { from: "Suwon", to: "Seoul" };
  const back = { from: "Seoul", to: "Suwon" };
  const visit = { from: "Suwon", to: "Osan" };
  const table = [
    { route: home, won: 1400 },
    { route: back, won: 1500 },
    { route: visit, won: 1200 },
  ];
  expect(monthTotal([home, back, home, visit], table)).toBe(5500);
});

test("a route that is not in the table is free", () => {
  expect(monthTotal([{ from: "Seoul", to: "Guro" }], [])).toBe(0);
});
