import type { Order } from "./order";

export function readOrders(text: string): Order[] {
  return JSON.parse(text) as Order[];
}
