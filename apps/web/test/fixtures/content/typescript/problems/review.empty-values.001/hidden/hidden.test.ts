import { expect, test } from "vitest";
import { patchBody } from "./main";

test("a cleared field is sent as null", () => {
  const before = { nickname: "mina", bio: "hello" };
  const body = patchBody(before, { nickname: "mina", bio: undefined });
  expect(JSON.parse(body)).toEqual({ bio: null });
});
