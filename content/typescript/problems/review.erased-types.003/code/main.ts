interface Bid {
  bidder: string;
  amount: number;
}

export function auctionWinner(body: string): string {
  const bids = JSON.parse(body) as Bid[];
  let winner = "";
  let highest = 0;
  for (const bid of bids) {
    if (bid.amount > highest) {
      highest = bid.amount;
      winner = bid.bidder;
    }
  }
  return winner;
}
