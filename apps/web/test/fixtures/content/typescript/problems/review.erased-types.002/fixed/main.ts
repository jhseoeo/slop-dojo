interface CartItem {
  name: string;
  price: unknown;
}

export function cartTotal(body: string): number {
  const items = JSON.parse(body) as CartItem[];
  let total = 0;
  for (const item of items) {
    const price = Number(item.price);
    if (Number.isNaN(price)) {
      throw new Error(`bad price: ${item.name}`);
    }
    total += price;
  }
  return total;
}
