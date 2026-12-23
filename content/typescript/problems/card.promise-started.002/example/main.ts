const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function brew(name: string): Promise<string> {
  console.log("start", name);
  await sleep(20);
  console.log("done", name);
  return name;
}

for (const name of ["latte", "tea"]) {
  await brew(name);
}

const drinks = ["cola", "milk"].map((name) => brew(name));
console.log("ordered");
console.log(await Promise.all(drinks));
