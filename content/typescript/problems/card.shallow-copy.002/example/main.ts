const base = { size: "L", toppings: ["cheese"] };

const own = { ...base, toppings: [...base.toppings, "ham"] };
console.log(base.toppings.join(", "));
console.log(own.toppings.join(", "));

const sides = [{ name: "cola", count: 1 }];

const more = sides.map((side) => ({ ...side, count: side.count + 1 }));
console.log(sides[0].count);
console.log(more[0].count);

const all = structuredClone(base);
all.toppings.push("olive");
console.log(base.toppings.join(", "));
