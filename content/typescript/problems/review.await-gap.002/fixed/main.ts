interface Trip {
  jackets: number;
  kids: string[];
}

type AskParent = (name: string) => Promise<boolean>;

export async function join(
  trip: Trip,
  name: string,
  askParent: AskParent,
): Promise<string> {
  if (trip.kids.length >= trip.jackets) {
    return "full";
  }
  const agreed = await askParent(name);
  if (!agreed) {
    return "not allowed";
  }
  if (trip.kids.length >= trip.jackets) {
    return "full";
  }
  trip.kids.push(name);
  return "joined";
}
