interface Trip {
  km: number;
}

const trip = JSON.parse('{"km": "12", "driver": "joon"}') as Trip;

console.log(trip.km + 3);
console.log(JSON.stringify(trip));
