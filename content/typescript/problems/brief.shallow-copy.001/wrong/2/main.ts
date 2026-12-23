interface Item {
  name: string;
  price: number;
}

interface Quote {
  no: string;
  items: Item[];
}

export function reprice(
  quote: Quote,
  no: string,
  name: string,
  price: number,
): Quote {
  const next = { ...quote, no, items: [...quote.items] };
  for (const item of next.items) {
    if (item.name === name) {
      item.price = price;
    }
  }
  return next;
}
