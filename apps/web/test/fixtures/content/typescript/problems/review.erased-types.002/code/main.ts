interface CartItem {
  name: string;
  price: number;
}

export function cartTotal(body: string): number {
  const items = JSON.parse(body) as CartItem[];
  let total = 0;
  for (const item of items) {
    total += item.price;
  }
  return total;
}
