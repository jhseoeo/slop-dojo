import { expect, test } from "vitest";
import { agreedEmails } from "./main";

test("people who agreed are listed in order", () => {
  const body = `[
    {"email": "mina@example.com", "agreed": "true"},
    {"email": "joon@example.com", "agreed": "true"}
  ]`;
  expect(agreedEmails(body)).toEqual(["mina@example.com", "joon@example.com"]);
});

test("no signups", () => {
  expect(agreedEmails("[]")).toEqual([]);
});
