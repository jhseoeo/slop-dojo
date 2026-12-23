import { expect, test } from "vitest";
import { interviewJson } from "./main";

const applicants = [
  {
    name: "mina",
    role: "design",
    portfolio: "mina.example",
    expectedPay: 5200,
  },
  {
    name: "joon",
    role: "backend",
    portfolio: "joon.example",
    expectedPay: 6100,
  },
  {
    name: "sora",
    role: "design",
    portfolio: "sora.example",
    expectedPay: 4800,
  },
];

test("only people who applied for the role are listed", () => {
  const cards = JSON.parse(interviewJson(applicants, "design")) as {
    name: string;
    portfolio: string;
  }[];
  expect(cards.map((card) => card.name)).toEqual(["mina", "sora"]);
  expect(cards[0]?.portfolio).toBe("mina.example");
});

test("nobody applied for the role", () => {
  expect(interviewJson(applicants, "sales")).toBe("[]");
});
