interface Rental {
  item: string;
  returnedAt?: string | null;
  memo?: string;
}

const tent: Rental = { item: "tent", returnedAt: null, memo: undefined };

console.log(tent.returnedAt ?? "not yet");
console.log(JSON.stringify(tent));
