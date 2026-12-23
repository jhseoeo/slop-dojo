interface Product {
  name: string;
  price: number;
  salePrice?: number;
}

export function labelJson(product: Product): string {
  const label = {
    name: product.name,
    price: product.price,
    salePrice: product.salePrice ?? null,
  };
  return JSON.stringify(label);
}
