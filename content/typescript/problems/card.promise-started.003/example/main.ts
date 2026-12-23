const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function brew(name: string): Promise<string> {
  console.log("start", name);
  await sleep(40);
  console.log("done", name);
  return name;
}

async function bake(): Promise<string> {
  await sleep(10);
  throw new Error("burnt");
}

try {
  await Promise.all([brew("latte"), bake()]);
  console.log("served");
} catch {
  console.log("refund");
}
