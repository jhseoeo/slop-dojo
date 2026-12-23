interface Bid {
  bidder: string;
  amount: string;
}

export function auctionWinner(body: string): string {
  const bids = JSON.parse(body) as Bid[];
  let winner = "";
  let highest = 0;
  for (const bid of bids) {
    const amount = Number(bid.amount);
    if (amount > highest) {
      highest = amount;
      winner = bid.bidder;
    }
  }
  return winner;
}
