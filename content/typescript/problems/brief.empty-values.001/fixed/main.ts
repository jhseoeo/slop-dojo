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
  return {
    to: order.to,
    time: change.time ?? order.time,
    card: change.card === undefined ? order.card : change.card,
  };
}
