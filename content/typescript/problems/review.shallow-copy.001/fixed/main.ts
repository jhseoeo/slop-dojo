interface Walk {
  date: string;
  dogs: string[];
}

export function nextWalk(last: Walk, date: string, newDog: string): Walk {
  const next = { ...last, date, dogs: [...last.dogs] };
  next.dogs.push(newDog);
  return next;
}
