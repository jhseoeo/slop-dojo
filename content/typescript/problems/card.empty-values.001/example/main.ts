interface Guest {
  name: string;
  waited?: number | null;
}

const mina: Guest = { name: "mina" };
const joon: Guest = { name: "joon", waited: undefined };
const sora: Guest = { name: "sora", waited: null };
const hana: Guest = { name: "hana", waited: 0 };

console.log(mina.waited === undefined);
console.log(sora.waited === undefined);
console.log("waited" in mina);
console.log("waited" in joon);

console.log(JSON.stringify(joon));
console.log(JSON.stringify(sora));

console.log(mina.waited ?? "unknown");
console.log(sora.waited ?? "unknown");
console.log(hana.waited ?? "unknown");
