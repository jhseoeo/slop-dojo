import { expect, test } from "vitest";
import { book } from "./main";

test("a free slot is booked", () => {
  const booked = [{ court: 1, hour: 9 }];
  expect(book(booked, { court: 2, hour: 9 })).toBe(true);
  expect(booked).toHaveLength(2);
});

test("a slot cannot be booked twice", () => {
  const booked: { court: number; hour: number }[] = [];
  const slot = { court: 1, hour: 9 };
  book(booked, slot);
  expect(book(booked, slot)).toBe(false);
});

test("the same court is free at another hour", () => {
  expect(book([{ court: 1, hour: 9 }], { court: 1, hour: 10 })).toBe(true);
});
