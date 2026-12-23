interface Subscription {
  paper: string;
  address: { city: string; street: string };
}

export function moveTo(now: Subscription, street: string): Subscription {
  return { ...now, address: { ...now.address, street } };
}
