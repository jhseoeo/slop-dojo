import { expect, test } from "vitest";
import { changeOrder } from "./main";

const order = { to: "sora", time: "11:00", card: "Happy birthday" };

test("only the time changes", () => {
  expect(changeOrder(order, '{"time": "15:00"}')).toEqual({
    to: "sora",
    time: "15:00",
    card: "Happy birthday",
  });
});

test("the card gets new words", () => {
  expect(changeOrder(order, '{"card": "Congratulations"}').card).toBe(
    "Congratulations",
  );
});
