const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function brew(name: string): Promise<string> {
  console.log("start", name);
  await sleep(20);
  console.log("done", name);
  return name;
}

const latte = brew("latte");
console.log("ordered");
console.log(await latte);
console.log(await latte);
