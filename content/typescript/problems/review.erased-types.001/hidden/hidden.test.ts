import { expect, test } from "vitest";
import { agreedEmails } from "./main";

test("people who did not agree get no mail", () => {
  const body = `[
    {"email": "mina@example.com", "agreed": "true"},
    {"email": "sora@example.com", "agreed": "false"}
  ]`;
  expect(agreedEmails(body)).toEqual(["mina@example.com"]);
});
