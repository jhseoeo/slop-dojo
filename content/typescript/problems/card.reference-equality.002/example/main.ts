const plants = [{ name: "basil", pot: 3 }];
const asked = { name: "basil", pot: 3 };

console.log(plants.includes(asked));
console.log(plants.includes(plants[0]));

const has = plants.some((p) => p.name === asked.name && p.pot === asked.pot);
console.log(has);
