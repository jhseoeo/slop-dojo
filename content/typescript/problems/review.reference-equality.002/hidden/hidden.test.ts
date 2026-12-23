import { expect, test } from "vitest";
import { monthTotal } from "./main";

test("rides and the table come from different companies", () => {
  const rides = JSON.parse(
    '[{"from":"Suwon","to":"Seoul"},{"from":"Suwon","to":"Seoul"}]',
  );
  const table = JSON.parse(
    '[{"route":{"to":"Seoul","from":"Suwon"},"won":1400}]',
  );
  expect(monthTotal(rides, table)).toBe(2800);
});
