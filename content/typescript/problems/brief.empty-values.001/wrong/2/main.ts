interface Order {
  to: string;
  time: string;
  card: string | null;
}

interface OrderChange {
  time?: string;
  card?: string | null;
}

export function changeOrder(order: Order, body: string): Order {
  const change = JSON.parse(body) as OrderChange;
  // Only a string is taken as a change, so null changes nothing.
  const card = typeof change.card === "string" ? change.card : order.card;
  return {
    to: order.to,
    time: change.time ?? order.time,
    card,
  };
}
