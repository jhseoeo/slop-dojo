const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

let coins = 10;

async function openChest(ms: number): Promise<void> {
  const before = coins;
  await sleep(ms);
  coins = before + 5;
}

async function winBattle(ms: number): Promise<void> {
  await sleep(ms);
  coins = coins + 3;
}

await Promise.all([openChest(20), winBattle(40)]);
console.log(coins);

await Promise.all([openChest(40), winBattle(20)]);
console.log(coins);
