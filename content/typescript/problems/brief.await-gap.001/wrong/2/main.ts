interface Form {
  won: number;
}

type Send = (won: number) => Promise<void>;

export async function donate(form: Form, send: Send): Promise<void> {
  await send(form.won);
}
