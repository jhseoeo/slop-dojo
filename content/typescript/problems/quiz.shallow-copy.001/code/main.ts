const spring = { guide: "mina", stops: ["lake", "temple"] };
const summer = { ...spring, guide: "joon" };
const autumn = { ...spring, stops: [...spring.stops] };

summer.stops.push("valley");

console.log(spring.guide);
console.log(spring.stops.length);
console.log(autumn.stops.length);
