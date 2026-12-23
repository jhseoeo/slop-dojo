const basil = { name: "basil", pot: 3 };
const asked = { pot: 3, name: "basil" };

const byObject = new Map<object, number>();
byObject.set(basil, 200);
console.log(byObject.get(basil));
console.log(byObject.get(asked));

const byText = new Map<string, number>();
byText.set(`${basil.name}/${basil.pot}`, 200);
console.log(byText.get(`${asked.name}/${asked.pot}`));

console.log(JSON.stringify(basil) === JSON.stringify(asked));
