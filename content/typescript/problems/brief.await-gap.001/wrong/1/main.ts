interface Form {
  won: number;
  done?: boolean;
}

type Send = (won: number) => Promise<void>;

export async function donate(form: Form, send: Send): Promise<void> {
  if (form.done) {
    return;
  }
  await send(form.won);
  form.done = true;
}
