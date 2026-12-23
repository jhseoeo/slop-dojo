import { expect, test } from "vitest";
import { boardJson } from "./main";

test("shows are listed by starting time", () => {
  const body = `[
    {"title": "Hamlet", "startsAt": "19:30", "fee": 900},
    {"title": "Cats", "startsAt": "14:00", "fee": 700}
  ]`;
  expect(boardJson(body)).toBe('{"lines":["14:00 Cats","19:30 Hamlet"]}');
});
