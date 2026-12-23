interface Desk {
  last: number;
}

type Print = (next: number) => Promise<string>;

export async function takeNumber(desk: Desk, print: Print): Promise<string> {
  const next = desk.last + 1;
  const paper = await print(next);
  desk.last = next;
  return paper;
}
