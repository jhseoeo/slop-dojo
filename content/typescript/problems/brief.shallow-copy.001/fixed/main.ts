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
  return {
    no,
    items: quote.items.map((item) =>
      item.name === name ? { ...item, price } : item,
    ),
  };
}
