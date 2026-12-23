const base = { size: "L", toppings: ["cheese"] };

const same = base;
same.size = "M";
console.log(base.size);

const copy = { ...base };
copy.size = "S";
console.log(base.size);

copy.toppings.push("olive");
console.log(base.toppings.join(", "));
