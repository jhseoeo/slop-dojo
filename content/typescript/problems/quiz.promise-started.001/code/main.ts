const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function run(machine: string, ms: number): Promise<void> {
  console.log(machine, "on");
  await sleep(ms);
  console.log(machine, "off");
}

const washer = run("washer", 40);
const dryer = run("dryer", 10);
console.log("read a book");
await washer;
await dryer;
