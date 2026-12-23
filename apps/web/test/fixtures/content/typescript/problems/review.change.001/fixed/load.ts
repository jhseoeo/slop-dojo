import type { Order } from "./order";

export function readOrders(text: string): Order[] {
  const orders = JSON.parse(text) as { id: string; total: string }[];
  return orders.map(({ id, total }) => ({ id, total: Number(total) }));
}
