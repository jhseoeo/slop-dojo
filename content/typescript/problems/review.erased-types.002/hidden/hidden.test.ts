import { expect, test } from "vitest";
import { interviewJson } from "./main";

test("each card has only the name, the role and the portfolio", () => {
  const applicants = [
    { name: "mina", role: "design", portfolio: "mina.example", expectedPay: 1 },
  ];
  expect(JSON.parse(interviewJson(applicants, "design"))).toEqual([
    { name: "mina", role: "design", portfolio: "mina.example" },
  ]);
});
