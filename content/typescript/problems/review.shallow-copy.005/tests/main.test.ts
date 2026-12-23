import { expect, test } from "vitest";
import { moveTo } from "./main";

test("the new subscription has the new street", () => {
  const now = {
    paper: "morning",
    address: { city: "Busan", street: "Old Road 1" },
  };
  expect(moveTo(now, "New Road 2")).toEqual({
    paper: "morning",
    address: { city: "Busan", street: "New Road 2" },
  });
});
