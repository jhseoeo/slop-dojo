import { readOrders } from "./load";

export function summary(text: string): string {
  return `${String(readOrders(text).length)} orders`;
}
