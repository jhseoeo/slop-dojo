export interface Letter {
  id: number;
  photo: string;
  memo: string;
  text?: string;
}

export function putBack(letters: Letter[], letter: Letter): Letter[] {
  return letters.map((old) => (old.id === letter.id ? letter : old));
}
