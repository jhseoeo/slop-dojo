import { readOrders } from "./load";
import { sumOrders } from "./sum";

export function summary(text: string): string {
  const orders = readOrders(text);
  return `${String(orders.length)} orders, ${String(sumOrders(orders))} won`;
}
