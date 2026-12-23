interface Walk {
  date: string;
  dogs: string[];
}

export function nextWalk(last: Walk, date: string, newDog: string): Walk {
  const next = { ...last, date };
  next.dogs.push(newDog);
  return next;
}
