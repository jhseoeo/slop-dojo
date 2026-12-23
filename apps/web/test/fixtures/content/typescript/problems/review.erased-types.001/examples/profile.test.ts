import { test } from "vitest";
import { profileJson } from "./main";

test("example", () => {
  const mina = { id: 7, name: "Mina", joinedOn: "2026-03-02", email: "m@a.kr" };
  console.log(`> ${profileJson({ ...mina, passwordHash: "x1" })}`);
});
