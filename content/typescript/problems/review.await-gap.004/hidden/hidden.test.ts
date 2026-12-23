import { expect, test } from "vitest";
import { vote } from "./main";

test("votes at the same time are all counted", async () => {
  const poll = { voted: new Set<string>(), yes: 0, no: 0 };
  const known = () => Promise.resolve(true);
  const answers = await Promise.all([
    vote(poll, "101", true, known),
    vote(poll, "102", true, known),
    vote(poll, "101", true, known),
  ]);
  expect(answers).toEqual(["counted", "counted", "already voted"]);
  expect(poll.yes).toBe(2);
});
