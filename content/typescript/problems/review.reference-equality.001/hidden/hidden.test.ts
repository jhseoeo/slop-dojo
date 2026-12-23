import { expect, test } from "vitest";
import { book } from "./main";

test("two teams asking for the same court and hour", () => {
  const booked = [{ court: 1, hour: 9 }];
  expect(book(booked, { court: 1, hour: 9 })).toBe(false);
  expect(booked).toHaveLength(1);
});
