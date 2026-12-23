import { expect, test } from "vitest";
import { auctionWinner } from "./main";

test("the highest bid wins", () => {
  const body = `[
    {"bidder": "mina", "amount": "120000"},
    {"bidder": "joon", "amount": "150000"},
    {"bidder": "sora", "amount": "135000"}
  ]`;
  expect(auctionWinner(body)).toBe("joon");
});

test("the first of two equal bids wins", () => {
  const body = `[
    {"bidder": "mina", "amount": "120000"},
    {"bidder": "joon", "amount": "120000"}
  ]`;
  expect(auctionWinner(body)).toBe("mina");
});

test("no bids", () => {
  expect(auctionWinner("[]")).toBe("");
});
