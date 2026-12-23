import { expect, test } from "vitest";
import { profileJson } from "./main";

test("nothing else is sent", () => {
  const json = profileJson({
    id: 7,
    name: "Mina",
    joinedOn: "2026-03-02",
    email: "mina@example.com",
    passwordHash: "x1",
  });
  expect(JSON.parse(json)).toEqual({ name: "Mina", joinedOn: "2026-03-02" });
});
