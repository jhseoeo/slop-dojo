import { expect, test } from "vitest";
import { vote } from "./main";

const known = () => Promise.resolve(true);

test("each home votes once", async () => {
  const poll = { voted: new Set<string>(), yes: 0, no: 0 };
  expect(await vote(poll, "101", true, known)).toBe("counted");
  expect(await vote(poll, "102", false, known)).toBe("counted");
  expect(await vote(poll, "101", false, known)).toBe("already voted");
  expect([poll.yes, poll.no]).toEqual([1, 1]);
});

test("a home outside the building cannot vote", async () => {
  const poll = { voted: new Set<string>(), yes: 0, no: 0 };
  const unknown = () => Promise.resolve(false);
  expect(await vote(poll, "999", true, unknown)).toBe("unknown home");
  expect(poll.yes).toBe(0);
});
