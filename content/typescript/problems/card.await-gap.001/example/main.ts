const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

let total = 0;

async function add(name: string, price: number, ms: number): Promise<void> {
  const before = total;
  console.log(name, "reads", before);
  await sleep(ms);
  total = before + price;
  console.log(name, "writes", total);
}

await Promise.all([add("latte", 4000, 20), add("tea", 3000, 40)]);
console.log("total", total);
