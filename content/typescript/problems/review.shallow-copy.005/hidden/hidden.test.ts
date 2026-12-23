import { expect, test } from "vitest";
import { moveTo } from "./main";

test("this week's paper still goes to the old street", () => {
  const now = {
    paper: "morning",
    address: { city: "Busan", street: "Old Road 1" },
  };
  moveTo(now, "New Road 2");
  expect(now.address.street).toBe("Old Road 1");
});
