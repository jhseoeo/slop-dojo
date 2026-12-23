import { expect, test } from "vitest";
import { patchBody } from "./main";

test("only the changed field is sent", () => {
  const before = { nickname: "mina", bio: "hello" };
  const body = patchBody(before, { nickname: "mina", bio: "hi" });
  expect(JSON.parse(body)).toEqual({ bio: "hi" });
});

test("nothing is sent when nothing changed", () => {
  const same = { nickname: "mina", bio: undefined };
  expect(patchBody(same, same)).toBe("{}");
});
