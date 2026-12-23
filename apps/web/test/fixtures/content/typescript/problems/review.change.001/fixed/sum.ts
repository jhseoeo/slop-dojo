import type { Order } from "./order";

export function sumOrders(orders: Order[]): number {
  return orders.reduce((sum, order) => sum + order.total, 0);
}
