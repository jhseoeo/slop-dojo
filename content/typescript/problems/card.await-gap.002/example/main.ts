const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

let total = 0;

async function add(name: string, price: number, ms: number): Promise<void> {
  await sleep(ms);
  const before = total;
  total = before + price;
  console.log(name, before, total);
}

await Promise.all([add("latte", 4000, 20), add("tea", 3000, 40)]);
console.log("total", total);

async function priceOf(price: number, ms: number): Promise<number> {
  await sleep(ms);
  return price;
}

async function addOneLine(price: number, ms: number): Promise<void> {
  total += await priceOf(price, ms);
}

total = 0;
await Promise.all([addOneLine(4000, 20), addOneLine(3000, 40)]);
console.log("one line", total);
