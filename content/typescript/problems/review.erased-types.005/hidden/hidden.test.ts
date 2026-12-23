import { expect, test } from "vitest";
import { boardJson } from "./main";

test("morning shows come first", () => {
  const body = `[
    {"title": "Hamlet", "startsAt": "19:30", "fee": 900},
    {"title": "Peter Pan", "startsAt": "09:30", "fee": 400},
    {"title": "Cats", "startsAt": "14:00", "fee": 700}
  ]`;
  expect(JSON.parse(boardJson(body))).toEqual({
    lines: ["09:30 Peter Pan", "14:00 Cats", "19:30 Hamlet"],
  });
});

test("the fee never reaches the board", () => {
  const body = '[{"title": "Hamlet", "startsAt": "19:30", "fee": 987654}]';
  expect(boardJson(body)).not.toContain("987654");
});
