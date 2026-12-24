import { test } from "vitest";
import { auctionWinner } from "./main";

test("example", () => {
  const bids = [
    { bidder: "mina", amount: "98000" },
    { bidder: "joon", amount: "120000" },
  ];
  console.log(`> ${auctionWinner(JSON.stringify(bids))}`);
});
