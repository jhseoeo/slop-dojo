export interface Order {
  customerId: string;
  item: string;
}

export function itemsByCustomer(orders: Order[]): [string, string[]][] {
  const groups = Map.groupBy(orders, (order) => order.customerId);
  return Array.from(groups, ([id, list]) => [
    id,
    list.map((order) => order.item),
  ]);
}
