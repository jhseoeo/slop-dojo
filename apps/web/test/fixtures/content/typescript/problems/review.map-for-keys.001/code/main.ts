export interface Order {
  customerId: string;
  item: string;
}

export function itemsByCustomer(orders: Order[]): [string, string[]][] {
  const groups = Object.groupBy(orders, (order) => order.customerId);
  return Object.entries(groups).map(([id, list = []]) => [
    id,
    list.map((order) => order.item),
  ]);
}
