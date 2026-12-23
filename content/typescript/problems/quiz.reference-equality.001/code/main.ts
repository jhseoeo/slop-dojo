const found = [{ item: "umbrella", color: "black" }];
const lost = { item: "umbrella", color: "black" };

const box = new Set(found);
box.add(found[0]);
box.add(lost);

console.log(found.includes(lost));
console.log(found.some((f) => f.color === lost.color));
console.log(box.size);
