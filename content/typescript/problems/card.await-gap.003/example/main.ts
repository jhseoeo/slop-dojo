const sleep = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

async function download(): Promise<string> {
  console.log("download");
  await sleep(20);
  return "latte 4000";
}

let menu: Promise<string> | undefined;

function getMenu(): Promise<string> {
  if (menu === undefined) {
    menu = download();
  }
  return menu;
}

const mina = getMenu();
const joon = getMenu();
console.log(mina === joon);
console.log(await mina);
console.log(await joon);
