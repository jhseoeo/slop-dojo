const mine = { page: 12 };
const yours = { page: 12 };
const same = mine;

console.log(mine === yours);
console.log(mine === same);
console.log(mine.page === yours.page);

const today = new Date("2026-01-05");
const picked = new Date("2026-01-05");
console.log(today === picked);
console.log(today.getTime() === picked.getTime());
