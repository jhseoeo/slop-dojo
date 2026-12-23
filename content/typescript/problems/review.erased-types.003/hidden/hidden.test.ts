import { expect, test } from "vitest";
import { auctionWinner } from "./main";

test("a bid with more digits beats a smaller one", () => {
  const body = `[
    {"bidder": "mina", "amount": "98000"},
    {"bidder": "joon", "amount": "120000"}
  ]`;
  expect(auctionWinner(body)).toBe("joon");
});
